#ifdef FOW_HOST_TEST
#include <node_api.h>
#else
#include <napi/native_api.h>
#endif
#include <zlib.h>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <deque>
#include <unordered_map>
#include <vector>

namespace {
constexpr size_t BlockSize = 512;
constexpr size_t RecordSize = 4 + BlockSize; // Fog.flatten: uint32 key followed by 64 bitmap rows.
constexpr size_t TileBlocks = 16384;
constexpr size_t Header = TileBlocks * 2;
constexpr size_t Stride = BlockSize + 3;
constexpr size_t MaxTile = Header + TileBlocks * Stride;
constexpr size_t MaxBlocks = 262144;
constexpr uint8_t Empty[BlockSize] = {};

struct Change {
    uint32_t key;
    uint8_t bits[BlockSize];
};
static_assert(sizeof(Change) == RecordSize);

// Nearby tiles often populate the same row. Mix the tile into the low
// bits as well, or a power-of-two hash table degenerates into long chains.
struct BlockHash {
    size_t operator()(uint32_t key) const
    {
        return (key ^ (key >> 16)) * 0x9e3779b1u;
    }
};

// Compare rows before computing the latitude-dependent area. Each cell
// uses the same spherical strip as Fog.cellArea, including at the poles.
struct Difference {
    double added = 0;
    double removed = 0;

    void count(uint32_t key, const uint8_t *before, const uint8_t *after)
    {
        constexpr double Pi = 3.141592653589793;
        constexpr double Step = 2 * Pi / 4194304;
        constexpr double Factor = 6371008.8 * 6371008.8 * Step;
        const uint32_t top = (key >> 23) * 8192 + ((key >> 7) & 127) * 64;
        for (size_t row = 0; row < 64; ++row) {
            uint64_t a, b;
            std::memcpy(&a, before + row * 8, 8);
            std::memcpy(&b, after + row * 8, 8);
            if (a == b) continue;
            const double angle = Pi * (1 - 2.0 * (top + row) / 4194304);
            const double area = Factor * (std::tanh(angle) - std::tanh(angle - Step));
            added += __builtin_popcountll(b & ~a) * area;
            removed += __builtin_popcountll(a & ~b) * area;
        }
    }
};

bool view(napi_env env, napi_value array, napi_typedarray_type type, void **data, size_t *size)
{
    napi_typedarray_type kind;
    napi_value backing, byteLength;
    size_t offset, length;
    uint32_t bytes;
    const size_t stride = type == napi_uint32_array ? 4 : 1;
    void *base;
    if (napi_get_typedarray_info(env, array, &kind, nullptr, nullptr, &backing, &offset) != napi_ok ||
        kind != type || napi_get_arraybuffer_info(env, backing, &base, &length) != napi_ok ||
        napi_get_named_property(env, array, "byteLength", &byteLength) != napi_ok ||
        napi_get_value_uint32(env, byteLength, &bytes) != napi_ok || bytes % stride ||
        !base || offset > length || bytes > length - offset) return false;
    *size = bytes / stride;
    *data = static_cast<uint8_t *>(base) + offset;
    return true;
}

bool setNumber(napi_env env, napi_value result, const char *key, double number)
{
    napi_value value;
    return napi_create_double(env, number, &value) == napi_ok &&
           napi_set_named_property(env, result, key, value) == napi_ok;
}
} // namespace

// Executed on a TaskPool worker. Keep the local buffer read-only and return
// just the replacement records and keys that are absent from the snapshot.
napi_value compareTiles(napi_env env, napi_callback_info info)
{
    auto fail = [&](const char *message) -> napi_value {
        napi_throw_error(env, nullptr, message);
        return nullptr;
    };
    size_t argc = 3, length, count;
    napi_value args[3];
    uint32_t tileCount;
    void *local, *ids;
    if (napi_get_cb_info(env, info, &argc, args, nullptr, nullptr) != napi_ok || argc != 3 ||
        napi_get_arraybuffer_info(env, args[0], &local, &length) != napi_ok || length % RecordSize ||
        (length && !local) || !view(env, args[1], napi_uint32_array, &ids, &count) ||
        napi_get_array_length(env, args[2], &tileCount) != napi_ok || tileCount != count || count > 20000)
        return fail("快照比对数据不完整。");

    std::unordered_map<uint32_t, const uint8_t *, BlockHash> remaining;
    remaining.reserve(length / RecordSize);
    for (size_t i = 0; i < length; i += RecordSize) {
        const auto *entry = static_cast<const uint8_t *>(local) + i;
        uint32_t key;
        std::memcpy(&key, entry, 4);
        remaining.emplace(key, entry + 4);
    }

    std::vector<uint8_t> raw(MaxTile);
    std::vector<bool> visited(262144);
    std::deque<Change> changes;
    Difference diff;
    size_t populated = 0;
    for (uint32_t t = 0; t < tileCount; ++t) {
        uint32_t tile;
        std::memcpy(&tile, static_cast<uint8_t *>(ids) + t * 4, 4);
        if (tile >= visited.size() || visited[tile]) return fail("存档瓦片编号无效。");
        visited[tile] = true;
        napi_value value;
        size_t size;
        void *data;
        if (napi_get_element(env, args[2], t, &value) != napi_ok ||
            !view(env, value, napi_uint8_array, &data, &size)) return fail("瓦片数据无效。");
        // A single bounded output buffer is reused. zlib verifies Adler-32.
        uLongf written = MaxTile;
        uLong consumed = size;
        const int status = uncompress2(raw.data(), &written, static_cast<uint8_t *>(data), &consumed);
        if (status != Z_OK || consumed != size) return fail("瓦片校验失败。");
        if (written < Header || (written - Header) % Stride) return fail("瓦片长度无效。");
        std::array<bool, TileBlocks> seen{};
        for (uint32_t i = 0; i < TileBlocks; ++i) {
            const size_t row = raw[2 * i] | (raw[2 * i + 1] << 8);
            if (!row) continue;
            if (row > (written - Header) / Stride || seen[row - 1]) return fail("瓦片块索引无效。");
            seen[row - 1] = true;
            const uint8_t *bits = raw.data() + Header + (row - 1) * Stride;
            if (!std::memcmp(bits, Empty, BlockSize)) continue;
            if (++populated > MaxBlocks) return fail("快照包含过多探索区域。");
            const uint32_t key = tile * TileBlocks + i;
            const auto it = remaining.find(key);
            const uint8_t *before = Empty;
            if (it != remaining.end()) {
                before = it->second;
                remaining.erase(it);
                if (!std::memcmp(before, bits, BlockSize)) continue;
            }
            diff.count(key, before, bits);
            changes.emplace_back();
            changes.back().key = key;
            std::memcpy(changes.back().bits, bits, BlockSize);
        }
    }
    if (!populated) return fail("未找到有效的探索数据。");

    napi_value result, changed, missing;
    void *records, *keys;
    if (napi_create_object(env, &result) != napi_ok ||
        napi_create_arraybuffer(env, changes.size() * RecordSize, &records, &changed) != napi_ok ||
        napi_create_arraybuffer(env, remaining.size() * 4, &keys, &missing) != napi_ok)
        return fail("快照比对空间不足。");
    auto *out = static_cast<uint8_t *>(records);
    for (const auto &change : changes) {
        std::memcpy(out, &change, RecordSize);
        out += RecordSize;
    }
    size_t index = 0;
    for (const auto &[key, bits] : remaining) {
        diff.count(key, bits, Empty);
        std::memcpy(static_cast<uint8_t *>(keys) + index++ * 4, &key, 4);
    }
    if (napi_set_named_property(env, result, "changed", changed) != napi_ok ||
        napi_set_named_property(env, result, "missing", missing) != napi_ok ||
        !setNumber(env, result, "added", diff.added) || !setNumber(env, result, "removed", diff.removed))
        return fail("快照比对未完成。");
    return result;
}
