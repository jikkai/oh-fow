#ifdef FOW_HOST_TEST
#include <node_api.h>
#else
#include <napi/native_api.h>
#endif
#include <zlib.h>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>

napi_value compareTiles(napi_env env, napi_callback_info info);

namespace {
constexpr int Size = 512;
constexpr int Stride = Size + 1; // One PNG filter byte per scanline.
using Bytes = std::vector<uint8_t>;

void put32(Bytes &bytes, uint32_t value)
{
    for (int shift = 24; shift >= 0; shift -= 8) bytes.push_back(value >> shift);
}

void chunk(Bytes &out, const char *name, const Bytes &payload)
{
    put32(out, payload.size());
    const auto offset = out.size();
    out.insert(out.end(), name, name + 4);
    out.insert(out.end(), payload.begin(), payload.end());
    put32(out, crc32(0, out.data() + offset, 4 + payload.size()));
}

// Store coverage, never accumulated opacity. A clearing visited several times
// or painted by overlapping strokes has the same transparency at every zoom.
Bytes png(const Bytes &mask, bool white, int fogAlpha, int size, int tintOpacity = 0, bool comparing = false)
{
    Bytes compressed(compressBound(mask.size()));
    uLongf length = compressed.size();
    if (compress2(compressed.data(), &length, mask.data(), mask.size(), Z_BEST_SPEED) != Z_OK) return {};
    compressed.resize(length);
    Bytes out{137, 80, 78, 71, 13, 10, 26, 10};
    Bytes header;
    put32(header, size);
    put32(header, size);
    header.insert(header.end(), {8, 3, 0, 0, 0});
    chunk(out, "IHDR", header);
    Bytes palette, alpha;
    for (int i = 0; i <= 63; ++i) {
        palette.push_back(white ? 255 : 9);
        palette.push_back(white ? 255 : 24);
        palette.push_back(white ? 255 : 44);
        alpha.push_back((fogAlpha * (63 - i) + 31) / 63);
    }
    auto addTint = [&](int red, int green, int blue, int strength) {
        // The two contributions occupy disjoint fractions of a pixel. Keep the
        // original fog and tint just the cleared fraction, even below one pixel.
        for (int i = 0; i <= 63; ++i) {
            const int fog = alpha[i];
            const int tint = (strength * i + 31) / 63;
            const int opacity = fog + tint;
            int channel = 3 * i;
            for (int value : {red, green, blue}) {
                const int color = palette[channel++];
                palette.push_back((fog * color + tint * value + opacity / 2) / opacity);
            }
            alpha.push_back(opacity);
        }
    };
    if (comparing) {
        addTint(0, 199, 197, 232);
        addTint(255, 99, 86, 239);
        addTint(255, 99, 86, 104);
        // Subdue shared streets in difference mode only. Keep the surrounding
        // fog and the two change palettes independent of this adjustment.
        for (int i = 1; i <= 63; ++i) alpha[i] += (i * 56 + 31) / 63;
    } else if (tintOpacity) {
        addTint(255, 199, 58, tintOpacity);
    }
    chunk(out, "PLTE", palette);
    chunk(out, "tRNS", alpha);
    chunk(out, "IDAT", compressed);
    chunk(out, "IEND", {});
    return out;
}

class Raster {
public:
    Raster(double left, double top, int zoom, double radius)
        : left_(left), top_(top), zoom_(zoom), scale_(std::ldexp(1.0, zoom - 13)), radius_(radius),
          side_(zoom >= 14 ? int(Size / scale_) + 9 : 0), grid_(side_ * side_),
          drawn_(zoom < 13 ? (Size + 8) * (Size + 8) : 0) {}

    void block(int x, int y, const uint8_t *bytes)
    {
        if (zoom_ <= 8) {
            dot(x + 32, y + 32);
            return;
        }
        if (zoom_ <= 10) {
            for (int row = 0; row < 8; ++row) {
                for (int bits = bytes[row]; bits; bits &= bits - 1) {
                    dot(x + __builtin_ctz(bits) * 8 + 4, y + row * 8 + 4);
                }
            }
            return;
        }
        const int pad = side_ ? 4 : int(std::ceil((radius_ + 1) / scale_));
        const int first = std::max(0, int(std::floor(top_)) - pad - y);
        const int last = std::min(64, int(std::ceil(top_ + Size / scale_)) + pad + 1 - y);
        for (int i = first * 8; i < last * 8; ++i) {
            for (int bits = bytes[i]; bits; bits &= bits - 1) {
                const int gx = x + (i % 8) * 8 + 7 - __builtin_ctz(bits);
                const int gy = y + i / 8;
                if (!side_) {
                    dot(gx, gy);
                } else {
                    const int col = gx - int(std::floor(left_)) + 4;
                    const int row = gy - int(std::floor(top_)) + 4;
                    if (col >= 0 && col < side_ && row >= 0 && row < side_) grid_[row * side_ + col] = 1;
                }
            }
        }
    }

    const Bytes &finish()
    {
        // Keep one more cell beyond the segment ends for smoothing across tile borders.
        for (int y = 1; y < side_ - 2; ++y) {
            for (int x = 1; x < side_ - 2; ++x) {
                const int at = y * side_ + x;
                if (!grid_[at]) continue;
                const auto p = center(x, y);
                dot(p.x, p.y);
                for (int dy = 0; dy <= 1; ++dy) {
                    for (int dx = dy ? -1 : 1; dx <= 1; ++dx) {
                        if (!grid_[at + dy * side_ + dx] || x + dx == 0) continue;
                        if (dx && dy && grid_[at + dx] && grid_[at + side_]) continue;
                        const auto q = center(x + dx, y + dy);
                        const int steps = std::clamp(int(std::ceil(std::sqrt(scale_))), 2, 8);
                        for (int k = 1; k < steps; ++k) {
                            dot(p.x + (q.x - p.x) * k / steps, p.y + (q.y - p.y) * k / steps);
                        }
                    }
                }
            }
        }
        // Stroke widening and diagonal smoothing can cover a one-bit gap.
        // At street scale keep the center of such a gap fully fogged.
        if (zoom_ >= 16) {
            for (int y = 1; y < side_ - 1; ++y) {
                for (int x = 1; x < side_ - 1; ++x) {
                    const int at = y * side_ + x;
                    if (grid_[at]) continue;
                    for (int offset : {1, side_, side_ - 1, side_ + 1}) {
                        if (grid_[at - offset] && grid_[at + offset]) {
                            dot(std::floor(left_) - 4 + x, std::floor(top_) - 4 + y, true);
                            break;
                        }
                    }
                }
            }
        }
        return mask_;
    }

    void highlight(Raster &recent, bool removed = false)
    {
        const Bytes &overlay = recent.finish();
        for (int y = 0; y < Size; ++y) {
            for (int x = 0; x < Size; ++x) {
                const int at = y * Stride + x + 1;
                // Older clearings dominate where only the new stroke's edge overlaps.
                const int coverage = mask_[at] & 63;
                if (!coverage || overlay[at] < coverage) continue;
                if (side_) {
                    // A wide stroke may overlap an older neighbouring street.
                    const int col = int(std::round(left_ + (x + 0.5) / scale_)) - int(std::floor(left_)) + 4;
                    const int row = int(std::round(top_ + (y + 0.5) / scale_)) - int(std::floor(top_)) + 4;
                    if (grid_[row * side_ + col] && !recent.grid_[row * side_ + col]) continue;
                }
                // A location can have both changes at overview scale. Interleave
                // their pixels, and keep even isolated removed cells visible.
                if (removed && mask_[at] >= 64 && ((x + y) & 1)) continue;
                const bool gap = zoom_ >= 14 && ((x + y) % 32) >= 20;
                mask_[at] = coverage + (removed ? (gap ? 192 : 128) : 64);
            }
        }
    }

private:
    struct Point { double x, y; };

    // At street scale a single grid step can be 64 pixels. Round bends without
    // moving endpoints or joining parallel paths separated by an unexplored cell.
    Point center(int x, int y) const
    {
        Point p{std::floor(left_) - 4 + x, std::floor(top_) - 4 + y};
        if (zoom_ < 16) return p;
        int sumX = 0, sumY = 0, count = 0;
        for (int dy = -1; dy <= 1; ++dy) {
            for (int dx = -1; dx <= 1; ++dx) {
                if ((!dx && !dy) || !grid_[(y + dy) * side_ + x + dx]) continue;
                sumX += dx;
                sumY += dy;
                ++count;
            }
        }
        if (count >= 2 && (sumX || sumY)) {
            const double weight = std::min(0.55 / count, 0.32 / std::hypot(sumX, sumY));
            p.x += sumX * weight;
            p.y += sumY * weight;
        }
        return p;
    }

    void dot(double gx, double gy, bool gap = false)
    {
        const double x = (gx - left_) * scale_ - 0.5;
        const double y = (gy - top_) * scale_ - 0.5;
        const double radius = gap ? 0.29 * scale_ : radius_;
        const double feather = gap ? 0.16 * scale_ : std::max(0.5, radius * 0.22);
        const double outer = radius + feather;
        if (x < -outer || y < -outer || x > Size + outer || y > Size + outer) return;
        if (!drawn_.empty() && outer <= 3) {
            const int pos = (int(std::floor(y + 0.5)) + 4) * (Size + 8) + int(std::floor(x + 0.5)) + 4;
            if (drawn_[pos]) return;
            drawn_[pos] = 1;
        }
        const int x0 = std::max(0, int(std::ceil(x - outer)));
        const int x1 = std::min(Size - 1, int(x + outer));
        const int y0 = std::max(0, int(std::ceil(y - outer)));
        const int y1 = std::min(Size - 1, int(y + outer));
        const double inner2 = (radius - feather) * (radius - feather);
        for (int py = y0; py <= y1; ++py) {
            const double dy2 = (py - y) * (py - y);
            auto row = mask_.data() + py * Stride + 1;
            for (int px = x0; px <= x1; ++px) {
                if (row[px] == (gap ? 0 : 63)) continue;
                const double d2 = dy2 + (px - x) * (px - x);
                if (d2 >= outer * outer) continue;
                const int coverage = d2 <= inner2 ? 63 :
                    std::min(63, int(std::ceil(63 * (outer - std::sqrt(d2)) / (2 * feather))));
                row[px] = gap ? std::min<int>(row[px], 63 - coverage) : std::max<int>(row[px], coverage);
            }
        }
    }

    double left_, top_;
    int zoom_;
    double scale_, radius_;
    int side_;
    Bytes grid_;
    Bytes drawn_;
    Bytes mask_ = Bytes(Stride * Size, 0);
};

napi_value render(napi_env env, napi_callback_info info)
{
    size_t argc = 1;
    napi_value arg = nullptr;
    auto fail = [&](const char *message) -> napi_value {
        napi_throw_error(env, nullptr, message);
        return nullptr;
    };
    if (napi_get_cb_info(env, info, &argc, &arg, nullptr, nullptr) != napi_ok || !argc) return fail("Missing tile");
    auto prop = [&](const char *name) {
        napi_value value = nullptr;
        napi_get_named_property(env, arg, name, &value);
        return value;
    };
    double left, top, radius;
    int32_t zoom;
    int32_t fogAlpha;
    bool white, comparing;
    if (napi_get_value_double(env, prop("left"), &left) != napi_ok || !std::isfinite(left) ||
        napi_get_value_double(env, prop("top"), &top) != napi_ok || !std::isfinite(top) ||
        std::abs(left) > 8388608 || std::abs(top) > 8388608 ||
        napi_get_value_int32(env, prop("zoom"), &zoom) != napi_ok || zoom < 0 || zoom > 19 ||
        napi_get_value_double(env, prop("radius"), &radius) != napi_ok || !(radius >= 0.5 && radius <= 80) ||
        napi_get_value_bool(env, prop("comparing"), &comparing) != napi_ok ||
        napi_get_value_bool(env, prop("white"), &white) != napi_ok ||
        napi_get_value_int32(env, prop("alpha"), &fogAlpha) != napi_ok || fogAlpha < 1 || fogAlpha > 255) return fail("Invalid tile geometry");
    // Both views are dedicated transfers. Read byte lengths from the backing
    // buffers so the size check is identical in the device and host runtimes.
    auto buffer = [&](const char *name, napi_typedarray_type type, void **data, size_t *length) {
        napi_value array = prop(name), backing = nullptr, lengthValue = nullptr;
        napi_typedarray_type kind;
        size_t offset = 0;
        uint32_t viewLength = 0;
        return napi_get_typedarray_info(env, array, &kind, nullptr, nullptr, &backing, &offset) == napi_ok &&
            kind == type && offset == 0 &&
            napi_get_arraybuffer_info(env, backing, data, length) == napi_ok &&
            napi_get_named_property(env, array, "byteLength", &lengthValue) == napi_ok &&
            napi_get_value_uint32(env, lengthValue, &viewLength) == napi_ok && viewLength == *length &&
            (!*length || *data);
    };
    size_t bytes, length;
    void *origins = nullptr, *pixels = nullptr;
    if (!buffer("origins", napi_int32_array, &origins, &bytes) || bytes % (2 * sizeof(int32_t)) ||
        !buffer("pixels", napi_uint8_array, &pixels, &length)) return fail("Invalid tile buffers");
    const size_t count = bytes / sizeof(int32_t);
    const size_t stride = zoom <= 8 ? 0 : (zoom <= 10 ? 8 : 512);
    if (length != count / 2 * stride) return fail("Incomplete tile");
    size_t recentBytes, recentLength;
    void *recentOrigins = nullptr, *recentPixels = nullptr;
    if (!buffer("recentOrigins", napi_int32_array, &recentOrigins, &recentBytes) ||
        !buffer("recentPixels", napi_uint8_array, &recentPixels, &recentLength) ||
        recentBytes % (2 * sizeof(int32_t)) || recentBytes > bytes ||
        recentLength != recentBytes / (2 * sizeof(int32_t)) * stride) return fail("Invalid highlight buffers");
    size_t lostBytes = 0, lostLength = 0;
    void *lostOrigins = nullptr, *lostPixels = nullptr;
    if (comparing && (!buffer("lostOrigins", napi_int32_array, &lostOrigins, &lostBytes) ||
        !buffer("lostPixels", napi_uint8_array, &lostPixels, &lostLength) ||
        lostBytes % (2 * sizeof(int32_t)) || lostBytes > bytes ||
        lostLength != lostBytes / (2 * sizeof(int32_t)) * stride)) return fail("Invalid loss buffers");
    Bytes encoded;
    if (!count) {
        // A uniform mask needs just one texel, even when it covers a full map tile.
        encoded = png({0, 0}, white, fogAlpha, 1);
    } else {
        Raster raster(left, top, zoom, radius);
        auto draw = [stride](Raster &target, void *positions, void *bits, size_t size) {
            auto xy = static_cast<const int32_t *>(positions);
            for (size_t i = 0; i < size / sizeof(int32_t); i += 2) {
                if (std::abs(double(xy[i])) > 8388608 || std::abs(double(xy[i+1])) > 8388608) return false;
                target.block(xy[i], xy[i+1], stride ? static_cast<const uint8_t *>(bits) + i / 2 * stride : nullptr);
            }
            return true;
        };
        if (!draw(raster, origins, pixels, bytes)) return fail("Invalid block");
        const auto &mask = raster.finish();
        if (recentBytes) {
            Raster recent(left, top, zoom, radius);
            if (!draw(recent, recentOrigins, recentPixels, recentBytes)) return fail("Invalid highlight block");
            raster.highlight(recent);
        }
        if (lostBytes) {
            Raster lost(left, top, zoom, radius);
            if (!draw(lost, lostOrigins, lostPixels, lostBytes)) return fail("Invalid loss block");
            raster.highlight(lost, true);
        }
        encoded = png(mask, white, fogAlpha, Size, recentBytes ? (zoom < 15 ? 195 : 128) : 0, comparing);
    }
    napi_value result;
    void *data;
    if (encoded.empty() || napi_create_arraybuffer(env, encoded.size(), &data, &result) != napi_ok)
        return fail("Unable to encode map tile");
    std::memcpy(data, encoded.data(), encoded.size());
    return result;
}

napi_value init(napi_env env, napi_value exports)
{
    napi_value fn;
    napi_create_function(env, "renderTile", NAPI_AUTO_LENGTH, render, nullptr, &fn);
    napi_set_named_property(env, exports, "renderTile", fn);
    napi_create_function(env, "compareTiles", NAPI_AUTO_LENGTH, compareTiles, nullptr, &fn);
    napi_set_named_property(env, exports, "compareTiles", fn);
    return exports;
}
} // namespace

#ifdef FOW_HOST_TEST
NAPI_MODULE(mist, init)
#else
static napi_module mistModule = {1, 0, nullptr, init, "mist", nullptr, {nullptr}};
extern "C" __attribute__((constructor)) void registerMist()
{
    napi_module_register(&mistModule);
}
#endif
