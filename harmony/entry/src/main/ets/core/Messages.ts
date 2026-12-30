// Source messages are also the stable identifiers used by the model, workers
// and local history. Only format them at the display boundary.
interface IMessage {
  tw: string;
  en: string;
  one?: string;
  de: string;
  deOne?: string;
  ja: string;
  ko: string;
}

export const messages = new Map<string, IMessage>([
  ['长时间未获有效定位或系统暂停记录时提示', { tw: '長時間未取得有效定位或系統暫停記錄時提示', en: 'Alert when location is lost or the system pauses recording', de: 'Bei fehlender Ortung oder einer Systempause benachrichtigen', ja: '有効な位置情報が途切れたときや、システムが記録を一時停止したときに通知', ko: '위치 정보가 끊기거나 시스템에서 기록을 일시 중지하면 알림' }],
  ['全览本次新增区域', { tw: '全覽本次新增區域', en: 'Show all new areas', de: 'Alle neu erkundeten Gebiete anzeigen', ja: '今回の新規探索エリアをすべて表示', ko: '이번에 새로 탐험한 지역 모두 보기' }],
  ['本次探索', { tw: '本次探索', en: 'This exploration', de: 'Diese Erkundung', ja: '今回の探索', ko: '이번 탐험' }],
  ['本次经过的区域已探索。', { tw: '本次經過的區域已探索。', en: 'You had already explored this area.', de: 'Du hast dieses Gebiet bereits erkundet.', ja: '今回はすでに探索したエリアを通りました。', ko: '이번에 지나간 곳은 이미 탐험한 지역입니다.' }],
  ['本次未获得有效定位。', { tw: '本次未取得有效定位。', en: 'No reliable location was recorded.', de: 'Es wurde kein zuverlässiger Standort ermittelt.', ja: '今回は有効な位置情報を取得できませんでした。', ko: '이번에는 유효한 위치 정보를 받지 못했습니다.' }],
  ['桌面卡片', { tw: '桌面卡片', en: 'Home screen widgets', de: 'Startbildschirm-Widgets', ja: 'ホーム画面のウィジェット', ko: '홈 화면 위젯' }],
  ['今日新增', { tw: '今日新增', en: 'New today', de: 'Heute neu', ja: '今日の新規探索', ko: '오늘 새로 탐험한 면적' }],
  ['查看记录', { tw: '檢視記錄', en: 'View recording', de: 'Aufzeichnung öffnen', ja: '記録を見る', ko: '기록 보기' }],
  ['请长按桌面应用图标添加卡片。', { tw: '請長按桌面應用程式圖示新增卡片。', en: 'Touch and hold the app icon on your home screen to add a widget.', de: 'Halte das App-Symbol auf dem Startbildschirm gedrückt, um ein Widget hinzuzufügen.', ja: 'ホーム画面のアプリアイコンを長押しして、ウィジェットを追加してください。', ko: '홈 화면에서 앱 아이콘을 길게 눌러 위젯을 추가하세요.' }],
  ['未记录', { tw: '未記錄', en: 'Not recording', de: 'Inaktiv', ja: '記録停止中', ko: '기록 안 함' }],
  ['记录正常', { tw: '記錄正常', en: 'Recording', de: 'Aufzeichnung läuft', ja: '記録中', ko: '기록 중' }],
  ['定位不稳定', { tw: '定位不穩定', en: 'Weak location', de: 'Schwaches Signal', ja: '測位が不安定', ko: '위치 불안정' }],
  ['已获得有效定位', { tw: '已取得有效定位', en: 'Location acquired', de: 'Standort ermittelt', ja: '位置を取得しました', ko: '위치 확인됨' }],
  ['定位已恢复', { tw: '定位已恢復', en: 'Location restored', de: 'Standort wieder verfügbar', ja: '測位が復帰しました', ko: '위치 수신 복구됨' }],
  ['暂时没有有效定位，正在等待恢复。', { tw: '暫時沒有有效定位，正在等待恢復。', en: 'Waiting for a reliable location to resume recording.', de: 'Warte auf einen zuverlässigen Standort, um weiter aufzuzeichnen.', ja: '有効な位置情報を待っています。取得でき次第、記録を再開します。', ko: '유효한 위치가 확인되면 기록을 재개합니다.' }],
  ['记录提醒', { tw: '記錄提醒', en: 'Recording alerts', de: 'Aufzeichnungshinweise', ja: '記録時の通知', ko: '기록 알림' }],
  ['记录异常', { tw: '記錄異常', en: 'Recording issue', de: 'Aufzeichnung gestört', ja: '記録の問題', ko: '기록 이상' }],
  ['记录异常提醒', { tw: '記錄異常提醒', en: 'Recording issues', de: 'Aufzeichnungsprobleme', ja: '記録の異常を通知', ko: '기록 이상 알림' }],
  ['触感反馈', { tw: '觸覺回饋', en: 'Haptic feedback', de: 'Haptisches Feedback', ja: '触覚フィードバック', ko: '햅틱 피드백' }],
  ['首次有效定位轻振一次，恢复定位轻振两次', { tw: '首次有效定位輕振一次，恢復定位輕振兩次', en: 'One tap on the first valid fix, two when location returns', de: 'Einmal bei der ersten Ortung, zweimal bei erneutem Empfang', ja: '初回の測位時に1回、復帰時に2回振動', ko: '첫 위치 확인 시 한 번, 위치 수신 복구 시 두 번 진동' }],
  ['长时间静止', { tw: '長時間靜止', en: 'No movement', de: 'Keine Bewegung', ja: '長時間の停止', ko: '장시간 정지' }],
  ['长时间静止提醒', { tw: '長時間靜止提醒', en: 'Inactivity reminder', de: 'Erinnerung bei Stillstand', ja: '静止時のリマインダー', ko: '장시간 정지 알림' }],
  ['连续静止 30 分钟后询问是否继续记录', { tw: '連續靜止 30 分鐘後詢問是否繼續記錄', en: 'Ask whether to keep recording after 30 minutes without moving', de: 'Nach 30 Minuten Stillstand fragen, ob die Aufzeichnung weiterlaufen soll', ja: '30分間移動がないときに記録を続けるか確認', ko: '30분 동안 움직임이 없으면 기록을 계속할지 확인' }],
  ['已静止 30 分钟，是否继续记录？', { tw: '已靜止 30 分鐘，是否繼續記錄？', en: 'No movement for 30 minutes. Keep recording?', de: 'Seit 30 Minuten keine Bewegung. Weiter aufzeichnen?', ja: '30分間移動がありません。記録を続けますか？', ko: '30분 동안 움직임이 없습니다. 계속 기록할까요?' }],
  ['后台提醒', { tw: '背景提醒', en: 'Background alerts', de: 'Hintergrundhinweise', ja: 'バックグラウンド通知', ko: '백그라운드 알림' }],
  ['应用在后台时，通过系统通知发送异常和静止提醒', { tw: 'App 在背景執行時，透過系統通知傳送異常和靜止提醒', en: 'Use system notifications for recording issues and inactivity while the app is in the background', de: 'Im Hintergrund bei Aufzeichnungsproblemen und Stillstand per Systemmitteilung informieren', ja: 'バックグラウンドでは記録の異常や静止をシステム通知でお知らせします', ko: '앱이 백그라운드에 있을 때 기록 이상 및 정지 상태를 시스템 알림으로 표시' }],
  ['请在系统设置中允许通知。', { tw: '請在系統設定中允許通知。', en: 'Allow notifications in system settings.', de: 'Erlaube Mitteilungen in den Systemeinstellungen.', ja: 'システム設定で通知を許可してください。', ko: '시스템 설정에서 알림을 허용하세요.' }],
  ['无法保存提醒设置。', { tw: '無法儲存提醒設定。', en: 'Could not save alert settings.', de: 'Hinweiseinstellungen konnten nicht gespeichert werden.', ja: '通知設定を保存できませんでした。', ko: '알림 설정을 저장할 수 없습니다.' }],
  ['实验功能', { tw: '實驗功能', en: 'Experiments', de: 'Experimente', ja: '試験機能', ko: '실험실' }],
  ['路线探索收益', { tw: '路線探索收益', en: 'Route exploration estimate', de: 'Erkundungsprognose', ja: 'ルートの探索見込み', ko: '경로 탐험 예상치' }],
  ['规划时显示未探索里程、占比和预计新增面积。', { tw: '規劃時顯示未探索里程、占比和預計新增面積。',
    en: 'Show unexplored distance, its share of the route and estimated new area.',
    de: 'Zeigt die unerkundete Strecke, ihren Anteil und die geschätzte neue Fläche.',
    ja: '未探索の距離と割合、新たに探索できる面積の目安を表示します。',
    ko: '미탐험 거리와 비율, 예상 신규 면적을 표시합니다.' }],
  ['探索优先路线', { tw: '探索優先路線', en: 'Exploration routes', de: 'Erkundungsrouten', ja: '探索優先ルート', ko: '탐험 우선 경로' }],
  ['为步行、骑行和驾车添加探索优先按钮，点按后向华为地图请求备选路线。', { tw: '為步行、騎行和開車加入探索優先按鈕，點按後向華為地圖查詢其他路線。',
    en: 'Add a button to request alternatives from Huawei Maps for walking, cycling and driving.',
    de: 'Fügt eine Taste für alternative Fuß-, Rad- und Autorouten von Huawei Maps hinzu.',
    ja: '徒歩、自転車、車の経路で、タップするとHUAWEI マップに別ルートをリクエストするボタンを追加します。',
    ko: '도보, 자전거, 자동차 경로에서 화웨이 지도에 대체 경로를 요청하는 버튼을 추가합니다.' }],
  ['附近未探索道路', { tw: '附近未探索道路', en: 'Nearby unexplored roads', de: 'Unerkundete Straßen in der Nähe', ja: '周辺の未探索の道', ko: '주변 미탐험 도로' }],
  ['以地图中心为起点，向华为地图查询 8 个方向的步行路线。点选结果查看路线。', { tw: '以地圖中心為起點，向華為地圖查詢 8 個方向的步行路線。點選結果查看路線。',
    en: 'Request walking routes from the map center in eight directions using Huawei Maps. Tap a result to view its route.',
    de: 'Huawei Maps sucht Fußwege von der Kartenmitte aus in acht Richtungen. Tippe auf einen Treffer, um die Route zu sehen.',
    ja: '地図の中心から8方向への徒歩ルートをHUAWEI マップで検索します。結果をタップするとルートを表示します。',
    ko: '화웨이 지도에서 지도 중심을 기준으로 8방향의 도보 경로를 검색합니다. 결과를 탭하면 경로가 표시됩니다.' }],
  ['查找路段', { tw: '尋找路段', en: 'Find roads', de: 'Straßen suchen', ja: '道を探す', ko: '도로 찾기' }],
  ['步行路线 {0}', { tw: '步行路線 {0}', en: 'Walking route {0}', de: 'Fußweg {0}', ja: '徒歩ルート {0}', ko: '도보 경로 {0}' }],
  ['连续未探索 {0} · 全程 {1}', { tw: '連續未探索 {0} · 全程 {1}',
    en: 'Unexplored stretch {0} · Total {1}',
    de: 'Unerkundeter Abschnitt {0} · Gesamt {1}',
    ja: '未探索区間 {0} · 全長 {1}',
    ko: '미탐험 구간 {0} · 전체 {1}' }],
  ['未找到符合条件的路段，请移动地图后重试。', { tw: '找不到符合條件的路段，請移動地圖後再試。',
    en: 'No matching roads found. Move the map and try again.',
    de: 'Keine passenden Straßen gefunden. Verschiebe die Karte und versuche es erneut.',
    ja: '該当する道がありません。地図を移動して再検索してください。',
    ko: '조건에 맞는 도로가 없습니다. 지도를 이동한 후 다시 시도하세요.' }],
  ['异常轨迹检查', { tw: '異常軌跡檢查', en: 'Check unusual tracks', de: 'Auffällige Spuren prüfen', ja: '不自然な軌跡の確認', ko: '이상 궤적 검사' }],
  ['在本机查找孤立探索格和过长的直线轨迹。结果可能包含正常出行，不会自动擦除。', { tw: '在本機尋找孤立探索格和過長的直線軌跡。結果可能包含正常行程，不會自動清除。',
    en: 'Check locally for isolated cells and long straight tracks. These may be real trips. Nothing is erased automatically.',
    de: 'Sucht lokal nach isolierten Zellen und langen geraden Spuren. Das können echte Wege sein. Nichts wird automatisch gelöscht.',
    ja: '孤立したマスと長い直線の軌跡を端末内で検索します。通常の移動も含まれるため、自動では消去しません。',
    ko: '기기에서 고립된 칸과 긴 직선 궤적을 찾습니다. 정상 이동일 수도 있으며 자동으로 지우지 않습니다.' }],
  ['开始检查', { tw: '開始檢查', en: 'Start check', de: 'Prüfung starten', ja: '確認を開始', ko: '검사 시작' }],
  ['点选位置查看地图，可补绘或擦除。最多显示 30 处。', { tw: '點選位置查看地圖，可補繪或擦除。最多顯示 30 處。',
    en: 'Tap a location to view the map, draw missing tracks or erase marks. Up to 30 locations are shown.',
    de: 'Tippe auf einen Ort, um Spuren zu prüfen, zu ergänzen oder zu löschen. Bis zu 30 Orte werden angezeigt.',
    ja: '位置をタップして地図を確認し、軌跡を描き足したり消したりできます。最大30か所表示します。',
    ko: '위치를 탭하여 지도를 확인하고 빠진 경로를 그리거나 지울 수 있습니다. 최대 30곳이 표시됩니다.' }],
  ['返回列表', { tw: '返回清單', en: 'Back to list', de: 'Zur Liste', ja: '一覧に戻る', ko: '목록으로' }],
  ['补绘', { tw: '補繪', en: 'Draw', de: 'Nachzeichnen', ja: '描き足す', ko: '그리기' }],
  ['擦除', { tw: '擦除', en: 'Erase', de: 'Radieren', ja: '消しゴム', ko: '지우기' }],
  ['没有发现可疑轨迹。', { tw: '沒有發現可疑軌跡。', en: 'No unusual tracks found.', de: 'Keine auffälligen Spuren gefunden.', ja: '不自然な軌跡は見つかりませんでした。', ko: '이상 궤적을 찾지 못했습니다.' }],
  ['检查失败，请重试。', { tw: '檢查失敗，請重試。', en: 'Check failed. Try again.', de: 'Prüfung fehlgeschlagen. Versuche es erneut.', ja: '確認に失敗しました。もう一度お試しください。', ko: '검사에 실패했습니다. 다시 시도하세요.' }],
  ['孤立区域 · {0} 格', { tw: '孤立區域 · {0} 格', en: 'Isolated area · {0} cells', de: 'Isolierter Bereich · {0} Zellen', ja: '孤立エリア · {0} マス', ko: '고립 구역 · {0}칸', one: 'Isolated area · {0} cell', deOne: 'Isolierter Bereich · {0} Zelle' }],
  ['直线延伸至少 {0}', { tw: '直線延伸至少 {0}', en: 'Straight track of at least {0}', de: 'Gerade Spur von mindestens {0}', ja: '{0} 以上の直線', ko: '{0} 이상의 직선' }],
  ['无法保存实验设置。', { tw: '無法儲存實驗設定。',
    en: 'Could not save experiment settings.',
    de: 'Experimenteinstellungen konnten nicht gespeichert werden.',
    ja: '試験機能の設定を保存できません。',
    ko: '실험실 설정을 저장할 수 없습니다.' }],
  ['未探索 {0} · {1} · 预计新增 {2}', { tw: '未探索 {0} · {1} · 預計新增 {2}',
    en: 'Unexplored {0} · {1} · Est. gain {2}',
    de: 'Unerkundet {0} · {1} · Neu ca. {2}',
    ja: '未探索 {0} · {1} · 新規見込 {2}',
    ko: '미탐험 {0} · {1} · 예상 신규 {2}' }],
  ['暂时无法估算探索收益', { tw: '暫時無法估算探索收益', en: 'Estimate unavailable', de: 'Prognose nicht verfügbar', ja: '現在は推定できません', ko: '예상치 계산 불가' }],
  ['未找到绕行少且新增面积更大的路线。', { tw: '找不到繞行少且新增面積更大的路線。',
    en: 'No route adds more area within the detour limit.',
    de: 'Keine Route mit mehr neuer Fläche innerhalb des Umweglimits gefunden.',
    ja: '迂回の上限内で新規面積が増えるルートは見つかりませんでした。',
    ko: '우회 한도 내에서 신규 면적이 더 큰 경로를 찾지 못했습니다.' }],
  ['绕行上限 25%', { tw: '繞行上限 25%', en: 'Up to 25% extra', de: 'Bis zu 25 % Umweg', ja: '迂回は最大25%', ko: '최대 25% 우회' }],
  ['正在比较…', { tw: '正在比較…', en: 'Comparing…', de: 'Vergleich…', ja: '比較中…', ko: '비교 중…' }],
  ['恢复原路线', { tw: '恢復原路線', en: 'Original route', de: 'Originalroute', ja: '元に戻す', ko: '원래 경로' }],
  ['探索优先', { tw: '探索優先', en: 'Explore more', de: 'Mehr erkunden', ja: '探索優先', ko: '탐험 우선' }],
  ['跟随缩放', { tw: '跟隨縮放', en: 'Follow zoom', de: 'Zoom beim Folgen', ja: '追従時のズーム', ko: '위치 추적 시 확대' }],
  ['保持当前', { tw: '維持目前比例', en: 'Keep current', de: 'Beibehalten', ja: '現在の倍率を維持', ko: '현재 배율 유지' }],
  ['按速度调整', { tw: '依速度調整', en: 'By speed', de: 'Nach Tempo', ja: '速度に合わせる', ko: '속도에 따라 조절' }],
  ['探索里程碑', { tw: '探索里程碑', en: 'Exploration milestones', de: 'Meilensteine', ja: '探索の節目', ko: '탐험 이정표' }],
  ['每升一级轻振一次', { tw: '每升一級輕振一次', en: 'A light tap for each level gained', de: 'Kurze Vibration bei jedem Stufenaufstieg', ja: 'レベルが上がるたびに一度振動', ko: '레벨이 오를 때마다 한 번씩 짧게 진동' }],
  ['黄环每满一圈轻振一次', { tw: '黃環每滿一圈輕振一次', en: 'A light tap each time the gold ring fills', de: 'Kurze Vibration bei jeder vollen goldenen Runde', ja: '黄色のリングが一周するたびに一度振動', ko: '노란 고리가 한 바퀴 찰 때마다 한 번씩 짧게 진동' }],
  ['每点亮一颗黄点轻振一次', { tw: '每點亮一顆黃點輕振一次', en: 'A light tap for each gold dot completed', de: 'Kurze Vibration bei jedem vollen goldenen Punkt', ja: '黄色の点が一つ点灯するたびに一度振動', ko: '노란 점이 하나 켜질 때마다 한 번씩 짧게 진동' }],
  ['无法保存里程碑设置。', { tw: '無法儲存里程碑設定。', en: 'Could not save milestone settings.', de: 'Meilensteine konnten nicht gespeichert werden.', ja: '探索の節目の設定を保存できませんでした。', ko: '이정표 설정을 저장할 수 없습니다.' }],
  // Databases
  ['数据库操作失败，请检查本机存储。', {
    tw: '資料庫操作失敗，請檢查裝置的儲存空間。',
    en: 'Database operation failed. Check device storage.',
    de: 'Datenbankfehler. Prüfe den Gerätespeicher.',
    ja: 'データベースの操作に失敗しました。端末の空き容量を確認してください。',
    ko: '데이터베이스 작업에 실패했습니다. 기기 저장 공간을 확인하세요.'
  }],
  ['删除「{0}」？', { tw: '刪除「{0}」？', en: 'Delete “{0}”?', de: '„{0}“ löschen?', ja: '「{0}」を削除しますか？', ko: '‘{0}’을(를) 삭제할까요?' }],
  ['将永久删除该库的 {0} 探索数据和本机快照。WebDAV 上的备份会保留。', {
    tw: '將永久刪除此資料庫的 {0} 探索資料和本機快照。WebDAV 上的備份會保留。',
    en: 'This permanently deletes {0} of explored area and all local snapshots in this database. WebDAV backups will be kept.',
    de: 'Dadurch werden {0} erkundete Fläche und alle lokalen Schnappschüsse dieser Datenbank dauerhaft gelöscht. WebDAV-Sicherungen bleiben erhalten.',
    ja: 'このデータベースの探索済みエリア {0} と端末内のスナップショットが完全に削除されます。WebDAV のバックアップは残ります。',
    ko: '이 데이터베이스의 탐색 영역 {0} 및 기기에 저장된 스냅샷이 영구 삭제됩니다. WebDAV 백업은 유지됩니다.'
  }],
  ['取消', { tw: '取消', en: 'Cancel', de: 'Abbrechen', ja: 'キャンセル', ko: '취소' }],
  ['删除', { tw: '刪除', en: 'Delete', de: 'Löschen', ja: '削除', ko: '삭제' }],
  ['正在对比探索区域', { tw: '正在比較探索區域', en: 'Comparing explored areas', de: 'Erkundete Flächen werden verglichen', ja: '探索済みエリアを比較中', ko: '탐색 영역 비교 중' }],
  ['这份数据库没有可合并的新增区域。', {
    tw: '這個資料庫沒有可合併的新增區域。',
    en: 'This database has no new areas to merge.',
    de: 'Diese Datenbank enthält keine neuen Flächen zum Zusammenführen.',
    ja: '統合できる新しいエリアはありません。',
    ko: '이 데이터베이스에는 병합할 새 영역이 없습니다.'
  }],
  ['合并到「{0}」？', { tw: '合併到「{0}」？', en: 'Merge into “{0}”?', de: 'Mit „{0}“ zusammenführen?', ja: '「{0}」に統合しますか？', ko: '‘{0}’에 병합할까요?' }],
  ['从「{0}」新增 {1}，合并后为 {2}。来源库保持不变。', {
    tw: '從「{0}」新增 {1}，合併後為 {2}。來源資料庫保持不變。',
    en: '“{0}” will add {1}, bringing the total to {2}. The source database will stay unchanged.',
    de: '„{0}“ fügt {1} hinzu. Die Gesamtfläche beträgt danach {2}. Die Quelldatenbank bleibt unverändert.',
    ja: '「{0}」から {1} が追加され、合計は {2} になります。統合元に変更はありません。',
    ko: '‘{0}’에서 {1} 추가되어 총 {2}이(가) 됩니다. 원본 데이터베이스는 변경되지 않습니다.'
  }],
  ['合并前会创建本机快照。', {
    tw: '合併前會建立本機快照。',
    en: 'A local snapshot will be saved before merging.',
    de: 'Vor dem Zusammenführen wird ein lokaler Schnappschuss gespeichert.',
    ja: '統合前に端末にスナップショットを保存します。',
    ko: '병합 전에 기기에 스냅샷을 저장합니다.'
  }],
  ['确认合并', { tw: '確認合併', en: 'Merge', de: 'Zusammenführen', ja: '統合', ko: '병합' }],
  ['已合并 {0}', { tw: '已合併 {0}', en: 'Merged {0}', de: '{0} hinzugefügt', ja: '{0} を統合しました', ko: '{0} 병합 완료' }],
  ['无法读取数据库，请重试。', {
    tw: '無法讀取資料庫，請重試。',
    en: 'Couldn’t read the database. Try again.',
    de: 'Datenbank konnte nicht gelesen werden. Versuche es erneut.',
    ja: 'データベースを読み込めません。もう一度お試しください。',
    ko: '데이터베이스를 읽을 수 없습니다. 다시 시도하세요.'
  }],
  ['数据库名称', { tw: '資料庫名稱', en: 'Database name', de: 'Datenbankname', ja: 'データベース名', ko: '데이터베이스 이름' }],
  ['改名后，新备份会写入新目录。原目录和快照会保留。', {
    tw: '改名後，新備份會寫入新目錄。原目錄和快照會保留。',
    en: 'New backups will go to a new folder after renaming. The original folder and snapshots will be kept.',
    de: 'Nach dem Umbenennen werden neue Sicherungen in einem neuen Ordner gespeichert. Der bisherige Ordner und die Schnappschüsse bleiben erhalten.',
    ja: '名前を変更すると、以降のバックアップは新しいフォルダに保存されます。元のフォルダとスナップショットは残ります。',
    ko: '이름을 바꾸면 이후 백업은 새 폴더에 저장됩니다. 기존 폴더와 스냅샷은 유지됩니다.'
  }],
  ['创建并切换', { tw: '建立並切換', en: 'Create & switch', de: 'Erstellen und wechseln', ja: '作成して切り替え', ko: '만들고 전환' }],
  ['保存名称', { tw: '儲存名稱', en: 'Save name', de: 'Namen speichern', ja: '名前を保存', ko: '이름 저장' }],
  ['当前数据库', { tw: '目前資料庫', en: 'Current database', de: 'Aktuelle Datenbank', ja: '現在のデータベース', ko: '현재 데이터베이스' }],
  ['切换数据库', { tw: '切換資料庫', en: 'Switch', de: 'Wechseln', ja: '切り替え', ko: '전환' }],
  ['管理{0}', { tw: '管理{0}', en: 'Manage {0}', de: '„{0}“ verwalten', ja: '「{0}」を管理', ko: '‘{0}’ 관리' }],
  ['重命名', { tw: '重新命名', en: 'Rename', de: 'Umbenennen', ja: '名前を変更', ko: '이름 변경' }],
  ['合并到当前库', { tw: '合併至目前資料庫', en: 'Merge into active', de: 'Mit aktiver Datenbank vereinen', ja: '現在のデータベースに統合', ko: '현재 데이터베이스에 병합' }],
  ['结束记录后可切换和管理数据库。', {
    tw: '結束記錄後可切換和管理資料庫。',
    en: 'Stop recording to switch or manage databases.',
    de: 'Beende die Aufzeichnung, um Datenbanken zu wechseln oder zu verwalten.',
    ja: '記録を終了すると、データベースの切り替えや管理ができます。',
    ko: '기록을 종료하면 데이터베이스를 전환하거나 관리할 수 있습니다.'
  }],
  ['新建数据库', { tw: '新增資料庫', en: 'New database', de: 'Neue Datenbank', ja: '新規データベース', ko: '새 데이터베이스' }],

  // Drawing and erasing
  ['移动', { tw: '移動', en: 'Pan', de: 'Verschieben', ja: '移動', ko: '이동' }],
  ['绘制', { tw: '繪製', en: 'Draw', de: 'Zeichnen', ja: '描画', ko: '그리기' }],
  ['连线', { tw: '連線', en: 'Line', de: 'Linie', ja: '直線', ko: '직선' }],
  ['无法更新连线端点', {
    tw: '無法更新連線端點',
    en: 'Couldn’t update the line endpoint.',
    de: 'Endpunkt konnte nicht aktualisiert werden.',
    ja: '終点を更新できません',
    ko: '끝점을 변경할 수 없습니다'
  }],
  ['坐标转换失败，请重新绘制。', {
    tw: '座標轉換失敗，請重新繪製。',
    en: 'Couldn’t convert coordinates. Draw again.',
    de: 'Koordinaten konnten nicht umgerechnet werden. Zeichne erneut.',
    ja: '座標を変換できません。描き直してください。',
    ko: '좌표를 변환할 수 없습니다. 다시 그리세요.'
  }],
  ['结束本段', { tw: '結束本段', en: 'Finish line', de: 'Linie beenden', ja: '区間を終了', ko: '구간 종료' }],
  ['新增 {0}', { tw: '新增 {0}', en: 'Added {0}', de: '{0} hinzugefügt', ja: '{0} 追加', ko: '{0} 추가' }],
  ['绘制路线', { tw: '繪製路線', en: 'Draw route', de: 'Route zeichnen', ja: 'ルートを描く', ko: '경로 그리기' }],
  ['保存', { tw: '儲存', en: 'Save', de: 'Speichern', ja: '保存', ko: '저장' }],
  ['撤销', { tw: '復原', en: 'Undo', de: 'Rückgängig', ja: '元に戻す', ko: '실행 취소' }],
  ['重做', { tw: '重做', en: 'Redo', de: 'Wiederholen', ja: 'やり直す', ko: '다시 실행' }],
  ['导出 GPX', { tw: '匯出 GPX', en: 'Export GPX', de: 'GPX-Export', ja: 'GPX を書き出す', ko: 'GPX 내보내기' }],
  ['单格', { tw: '單格', en: 'Cell', de: 'Feld', ja: '1マス', ko: '한 칸' }],
  ['地图尚未稳定，请重新选择单格。', {
    tw: '地圖尚未穩定，請重新選擇單格。',
    en: 'Wait for the map to stop moving, then select a cell again.',
    de: 'Warte, bis die Karte stillsteht, und wähle das Feld erneut aus.',
    ja: '地図が止まってから、もう一度マスを選んでください。',
    ko: '지도가 멈추면 칸을 다시 선택하세요.'
  }],
  ['此格没有探索记录', {
    tw: '此格沒有探索記錄',
    en: 'This cell hasn’t been explored.',
    de: 'Dieses Feld wurde noch nicht erkundet.',
    ja: 'このマスは未探索です',
    ko: '아직 탐색하지 않은 칸입니다'
  }],
  ['没有擦到已探索区域', {
    tw: '沒有擦到已探索區域',
    en: 'No explored area was erased.',
    de: 'Keine erkundete Fläche entfernt.',
    ja: '探索済みエリアは消去されていません',
    ko: '지워진 탐색 영역이 없습니다'
  }],
  ['坐标转换失败，请重新擦除。', {
    tw: '座標轉換失敗，請重新擦除。',
    en: 'Couldn’t convert coordinates. Try erasing again.',
    de: 'Koordinaten konnten nicht umgerechnet werden. Versuche es erneut.',
    ja: '座標を変換できません。もう一度消去してください。',
    ko: '좌표를 변환할 수 없습니다. 다시 지우세요.'
  }],
  ['涂抹', { tw: '塗抹', en: 'Brush', de: 'Pinsel', ja: 'ブラシ', ko: '브러시' }],
  ['请放大到街道级别再涂抹', {
    tw: '請先放大到街道層級再塗抹',
    en: 'Zoom in to street level to use the brush.',
    de: 'Zoome bis zur Straßenebene, um den Pinsel zu verwenden.',
    ja: '通りが見えるまで拡大してからブラシを使ってください',
    ko: '도로가 보일 때까지 확대한 후 브러시를 사용하세요'
  }],
  ['待擦除 {0}', { tw: '待擦除 {0}', en: 'Erase {0}', de: '{0} entfernen', ja: '消去予定 {0}', ko: '삭제 예정 {0}' }],
  ['橡皮擦', { tw: '橡皮擦', en: 'Eraser', de: 'Radierer', ja: '消しゴム', ko: '지우개' }],
  ['点蓝格擦除，红格待保存', {
    tw: '點選藍格擦除，紅格尚未儲存',
    en: 'Tap blue to erase. Red marks pending changes.',
    de: 'Tippe zum Entfernen auf Blau. Rot zeigt vorgemerkte Änderungen.',
    ja: '青いマスをタップして消去。赤は保存前の変更です',
    ko: '파란 칸을 눌러 지우세요. 빨간색은 저장 전 변경 사항입니다'
  }],
  ['在轨迹上涂抹，松手预览', {
    tw: '在軌跡上塗抹，鬆手預覽',
    en: 'Brush over a track and release to preview.',
    de: 'Streiche über eine Spur und lass los, um die Vorschau zu sehen.',
    ja: '軌跡をなぞり、指を離してプレビュー',
    ko: '경로를 문지른 후 손을 떼면 미리 볼 수 있습니다'
  }],
  ['移动或缩放，选择要擦除的区域', {
    tw: '移動或縮放，選擇要擦除的區域',
    en: 'Pan or zoom to find an area to erase.',
    de: 'Verschiebe oder zoome die Karte, um eine Fläche zum Entfernen zu finden.',
    ja: '地図を移動または拡大縮小して消去範囲を選択',
    ko: '지도를 이동하거나 확대·축소해 지울 영역을 선택하세요'
  }],
  ['小号橡皮擦', { tw: '小號橡皮擦', en: 'Small eraser', de: 'Kleiner Radierer', ja: '消しゴム（小）', ko: '작은 지우개' }],
  ['中号橡皮擦', { tw: '中號橡皮擦', en: 'Medium eraser', de: 'Mittlerer Radierer', ja: '消しゴム（中）', ko: '중간 지우개' }],
  ['大号橡皮擦', { tw: '大號橡皮擦', en: 'Large eraser', de: 'Großer Radierer', ja: '消しゴム（大）', ko: '큰 지우개' }],

  // Calendar and map comparison
  ['基准', { tw: '基準', en: 'From', de: 'Von', ja: '基準', ko: '기준' }],
  ['对照', { tw: '對照', en: 'To', de: 'Bis', ja: '比較先', ko: '비교' }],
  ['差异', { tw: '差異', en: 'Diff', de: 'Differenz', ja: '差分', ko: '차이' }],
  ['全部', { tw: '全部', en: 'All', de: 'Alle', ja: 'すべて', ko: '전체' }],
  ['未找到这份快照。', { tw: '找不到這份快照。', en: 'Snapshot not found.', de: 'Schnappschuss nicht gefunden.', ja: 'スナップショットが見つかりません。', ko: '스냅샷을 찾을 수 없습니다.' }],
  ['读取快照失败，请检查文件或网络。', {
    tw: '讀取快照失敗，請檢查檔案或網路。',
    en: 'Couldn’t read the snapshot. Check the file or your connection.',
    de: 'Schnappschuss konnte nicht gelesen werden. Prüfe die Datei oder deine Verbindung.',
    ja: 'スナップショットを読み込めません。ファイルやネットワークを確認してください。',
    ko: '스냅샷을 읽을 수 없습니다. 파일이나 네트워크를 확인하세요.'
  }],
  ['连接 WebDAV 后可查看此库的历史快照。', {
    tw: '連線至 WebDAV 後可檢視此資料庫的歷史快照。',
    en: 'Connect to WebDAV to see snapshots for this database.',
    de: 'Verbinde dich mit WebDAV, um Schnappschüsse dieser Datenbank anzuzeigen.',
    ja: 'WebDAV に接続すると、このデータベースの過去のスナップショットを確認できます。',
    ko: 'WebDAV에 연결하면 이 데이터베이스의 이전 스냅샷을 볼 수 있습니다.'
  }],
  ['正在读取备份历史', { tw: '正在讀取備份記錄', en: 'Loading backup history', de: 'Sicherungsverlauf wird geladen', ja: 'バックアップ履歴を読み込み中', ko: '백업 기록 불러오는 중' }],
  ['快照缺少日期，请从备份历史选择文件。', {
    tw: '快照缺少日期，請從備份記錄選擇檔案。',
    en: 'Snapshots have no dates. Choose a file from backup history.',
    de: 'Schnappschüsse ohne Datum. Wähle eine Datei im Sicherungsverlauf aus.',
    ja: '日付がありません。バックアップ履歴からファイルを選んでください。',
    ko: '스냅샷에 날짜가 없습니다. 백업 기록에서 파일을 선택하세요.'
  }],
  ['此库暂无 WebDAV 快照。', {
    tw: '此資料庫尚無 WebDAV 快照。',
    en: 'No WebDAV snapshots for this database yet.',
    de: 'Für diese Datenbank gibt es noch keine WebDAV-Schnappschüsse.',
    ja: 'このデータベースにはまだ WebDAV スナップショットがありません。',
    ko: '이 데이터베이스에는 아직 WebDAV 스냅샷이 없습니다.'
  }],
  ['选择月份', { tw: '選擇月份', en: 'Choose month', de: 'Monat wählen', ja: '月を選択', ko: '월 선택' }],
  ['{0} 年', { tw: '{0} 年', en: '{0}', de: '{0}', ja: '{0}年', ko: '{0}년' }],
  ['对比当天首末两份', {
    tw: '比較當天第一份和最後一份快照',
    en: 'Compare first and last of the day',
    de: 'Ersten und letzten Stand des Tages vergleichen',
    ja: 'その日の最初と最後を比較',
    ko: '이날의 처음과 마지막 스냅샷 비교'
  }],
  ['正在读取快照', { tw: '正在讀取快照', en: 'Reading snapshot', de: 'Schnappschuss wird gelesen', ja: 'スナップショットを読み込み中', ko: '스냅샷 불러오는 중' }],
  ['两个时间点的探索区域相同。', {
    tw: '兩個時間點的探索區域相同。',
    en: 'The explored areas are identical.',
    de: 'Die erkundeten Flächen sind identisch.',
    ja: '両時点の探索済みエリアは同じです。',
    ko: '두 시점의 탐색 영역이 같습니다.'
  }],
  ['{0}日，{1}', { tw: '{0}日，{1}', en: 'Day {0}, {1}', de: 'Tag {0}, {1}', ja: '{0}日、{1}', ko: '{0}일, {1}' }],
  ['{0} 份快照', {
    tw: '{0} 份快照',
    en: '{0} snapshots',
    one: '{0} snapshot',
    de: '{0} Schnappschüsse',
    deOne: '{0} Schnappschuss',
    ja: 'スナップショット {0} 件',
    ko: '스냅샷 {0}개'
  }],
  ['上个月', { tw: '上個月', en: 'Previous month', de: 'Vormonat', ja: '前月', ko: '이전 달' }],
  ['下个月', { tw: '下個月', en: 'Next month', de: 'Nächster Monat', ja: '翌月', ko: '다음 달' }],
  ['本月', { tw: '本月', en: 'This month', de: 'Dieser Monat', ja: '今月', ko: '이번 달' }],
  ['一', { tw: '一', en: 'Mon', de: 'Mo', ja: '月', ko: '월' }],
  ['二', { tw: '二', en: 'Tue', de: 'Di', ja: '火', ko: '화' }],
  ['三', { tw: '三', en: 'Wed', de: 'Mi', ja: '水', ko: '수' }],
  ['四', { tw: '四', en: 'Thu', de: 'Do', ja: '木', ko: '목' }],
  ['五', { tw: '五', en: 'Fri', de: 'Fr', ja: '金', ko: '금' }],
  ['六', { tw: '六', en: 'Sat', de: 'Sa', ja: '土', ko: '토' }],
  ['日', { tw: '日', en: 'Sun', de: 'So', ja: '日', ko: '일' }],
  ['单份', { tw: '單份', en: 'One', de: 'Einer', ja: '1件', ko: '1개' }],
  ['多份', { tw: '多份', en: 'Multiple', de: 'Mehrere', ja: '複数', ko: '여러 개' }],
  ['日期未知', { tw: '日期未知', en: 'Unknown date', de: 'Datum unbekannt', ja: '日付不明', ko: '날짜 미상' }],
  ['当前地图', { tw: '目前地圖', en: 'Current map', de: 'Aktuelle Karte', ja: '現在の地図', ko: '현재 지도' }],
  ['本机', { tw: '本機', en: 'Local', de: 'Lokal', ja: '端末内', ko: '이 기기' }],
  ['选择基准快照', { tw: '選擇基準快照', en: 'Select start', de: 'Anfang wählen', ja: '基準を選択', ko: '기준 선택' }],
  ['选择对照快照', { tw: '選擇對照快照', en: 'Select end', de: 'Ende wählen', ja: '比較先を選択', ko: '비교 대상 선택' }],
  ['对比区间', { tw: '比較區間', en: 'Compare', de: 'Vergleichen', ja: '期間を比較', ko: '기간 비교' }],
  ['取消选择', { tw: '取消選擇', en: 'Cancel', de: 'Abbrechen', ja: '選択解除', ko: '선택 해제' }],
  ['改用快照', { tw: '改用快照', en: 'Use snapshot', de: 'Schnappschuss verwenden', ja: 'スナップショットを使う', ko: '스냅샷 사용' }],
  ['与当前地图对比', { tw: '與目前地圖比較', en: 'Compare with current map', de: 'Mit aktueller Karte vergleichen', ja: '現在の地図と比較', ko: '현재 지도와 비교' }],
  ['查看地图差异', { tw: '檢視地圖差異', en: 'View map changes', de: 'Kartenänderungen anzeigen', ja: '地図の差分を見る', ko: '지도 차이 보기' }],
  ['返回', { tw: '返回', en: 'Back', de: 'Zurück', ja: '戻る', ko: '뒤로' }],
  ['探索日历', { tw: '探索日曆', en: 'Calendar', de: 'Kalender', ja: '探索カレンダー', ko: '탐색 달력' }],
  ['刷新快照', { tw: '重新整理快照', en: 'Refresh snapshots', de: 'Schnappschüsse aktualisieren', ja: 'スナップショットを更新', ko: '스냅샷 새로고침' }],
  ['存档与备份', { tw: '存檔與備份', en: 'Archives & backups', de: 'Archive und Sicherungen', ja: 'アーカイブとバックアップ', ko: '보관 파일 및 백업' }],
  ['刷新', { tw: '重新整理', en: 'Refresh', de: 'Aktualisieren', ja: '更新', ko: '새로고침' }],
  ['之前', { tw: '之前', en: 'Before', de: 'Vorher', ja: '変更前', ko: '이전' }],
  ['快照', { tw: '快照', en: 'Saved', de: 'Gespeichert', ja: '保存時', ko: '저장 시점' }],
  ['当前', { tw: '目前', en: 'Now', de: 'Jetzt', ja: '現在', ko: '현재' }],
  ['上一个区间', { tw: '上一個區間', en: 'Previous interval', de: 'Voriger Zeitraum', ja: '前の期間', ko: '이전 기간' }],
  ['下一个区间', { tw: '下一個區間', en: 'Next interval', de: 'Nächster Zeitraum', ja: '次の期間', ko: '다음 기간' }],
  ['新增', { tw: '新增', en: 'Added', de: 'Hinzugekommen', ja: '増加', ko: '추가' }],
  ['减少', { tw: '減少', en: 'Lost', de: 'Verloren', ja: '減少', ko: '감소' }],
  ['净变化', { tw: '淨變化', en: 'Net change', de: 'Nettoänderung', ja: '純増減', ko: '순변화' }],
  ['此区间没有新增区域。', {
    tw: '此區間沒有新增區域。',
    en: 'No areas were added in this interval.',
    de: 'In diesem Zeitraum kamen keine Flächen hinzu.',
    ja: 'この期間に増えたエリアはありません。',
    ko: '이 기간에 추가된 영역이 없습니다.'
  }],
  ['此区间没有减少区域。', {
    tw: '此區間沒有減少區域。',
    en: 'No areas were lost in this interval.',
    de: 'In diesem Zeitraum gingen keine Flächen verloren.',
    ja: 'この期間に減ったエリアはありません。',
    ko: '이 기간에 줄어든 영역이 없습니다.'
  }],
  ['地图差异', { tw: '地圖差異', en: 'Changes', de: 'Änderungen', ja: '地図の差分', ko: '지도 차이' }],
  ['之后', { tw: '之後', en: 'After', de: 'Nachher', ja: '変更後', ko: '이후' }],
  ['选择基准', { tw: '選擇基準', en: 'Choose start', de: 'Anfang wählen', ja: '基準を選択', ko: '기준 선택' }],
  ['选择对照', { tw: '選擇對照', en: 'Choose end', de: 'Ende wählen', ja: '比較先を選択', ko: '비교 대상 선택' }],
  ['更换对比日期', { tw: '更換比較日期', en: 'Change comparison dates', de: 'Vergleichszeitraum ändern', ja: '比較する日付を変更', ko: '비교 날짜 변경' }],

  // Exploration and recording
  ['点阵底图加载失败，仅显示探索足迹。', {
    tw: '點陣底圖載入失敗，僅顯示探索足跡。',
    en: 'Couldn’t load the world map. Only explored areas are shown.',
    de: 'Weltkarte konnte nicht geladen werden. Nur erkundete Flächen werden angezeigt.',
    ja: '世界地図を読み込めません。探索の足跡のみ表示します。',
    ko: '세계 지도를 불러올 수 없어 탐색한 곳만 표시합니다.'
  }],
  ['探索面积', { tw: '探索面積', en: 'Area explored', de: 'Erkundete Fläche', ja: '探索面積', ko: '탐색 면적' }],
  ['已探索 {0} 格', { tw: '已探索 {0} 格', en: '{0} cells', one: '{0} cell', de: '{0} Felder', deOne: '{0} Feld', ja: '探索済み {0} マス', ko: '{0}칸 탐색' }],
  ['探索范围', { tw: '探索範圍', en: 'Explored extent', de: 'Ausdehnung', ja: '探索範囲', ko: '탐색 범위' }],
  ['全览', { tw: '全覽', en: 'View all', de: 'Alles anzeigen', ja: '全体', ko: '전체' }],
  ['最北', { tw: '最北', en: 'North', de: 'Norden', ja: '最北', ko: '최북단' }],
  ['最南', { tw: '最南', en: 'South', de: 'Süden', ja: '最南', ko: '최남단' }],
  ['最西', { tw: '最西', en: 'West', de: 'Westen', ja: '最西', ko: '최서단' }],
  ['最东', { tw: '最東', en: 'East', de: 'Osten', ja: '最東', ko: '최동단' }],
  ['在地图上查看{0}点', { tw: '在地圖上檢視{0}點', en: 'Show on map · {0}', de: 'Auf Karte zeigen · {0}', ja: '地図で{0}端を見る', ko: '지도에서 {0} 보기' }],
  ['在地图上查看全部足迹', {
    tw: '在地圖上檢視全部足跡',
    en: 'Show all explored areas on the map',
    de: 'Alle erkundeten Flächen auf der Karte zeigen',
    ja: '地図ですべての足跡を見る',
    ko: '지도에서 모든 발자취 보기'
  }],
  ['无法显示探索位置。', {
    tw: '無法顯示探索位置。',
    en: 'Couldn’t show the explored area on the map.',
    de: 'Erkundete Fläche konnte nicht auf der Karte angezeigt werden.',
    ja: '探索した場所を表示できません。',
    ko: '탐색한 위치를 표시할 수 없습니다.'
  }],
  ['查看全球', { tw: '檢視全球', en: 'World', de: 'Welt', ja: '世界全体', ko: '세계 보기' }],
  ['放大足迹', { tw: '放大足跡', en: 'Zoom in', de: 'Vergrößern', ja: '足跡を拡大', ko: '발자취 확대' }],
  ['探索范围点阵图', { tw: '探索範圍點陣圖', en: 'Dot map of your explored area', de: 'Punktkarte deiner erkundeten Fläche', ja: '探索範囲のドットマップ', ko: '탐색 범위 점 지도' }],
  ['全球探索点阵图', { tw: '全球探索點陣圖', en: 'World exploration dot map', de: 'Punktkarte der Welterkundung', ja: '世界の探索ドットマップ', ko: '세계 탐색 점 지도' }],
  ['探索足迹', { tw: '探索足跡', en: 'Explored', de: 'Erkundet', ja: '探索の足跡', ko: '탐색한 곳' }],
  ['全球覆盖率', { tw: '全球覆蓋率', en: 'Coverage', de: 'Abdeckung', ja: '世界の探索率', ko: '세계 탐색률' }],
  ['地图与迷雾', { tw: '地圖與迷霧', en: 'Map & fog', de: 'Karte und Nebel', ja: '地図と霧', ko: '지도와 안개' }],
  ['展开地图选项', { tw: '展開地圖選項', en: 'Expand map options', de: 'Kartenoptionen einblenden', ja: '地図の設定を展開', ko: '지도 옵션 펼치기' }],
  ['收起地图选项', { tw: '收合地圖選項', en: 'Collapse map options', de: 'Kartenoptionen einklappen', ja: '地図の設定を折りたたむ', ko: '지도 옵션 접기' }],
  ['迷雾与探索', { tw: '迷霧與探索', en: 'Fog and exploration', de: 'Nebel und Erkundung', ja: '霧と探索', ko: '안개 및 탐색' }],
  ['迷雾透明度', { tw: '迷霧透明度', en: 'Fog transparency', de: 'Nebeltransparenz', ja: '霧の透明度', ko: '안개 투명도' }],
  ['规划路线时淡化迷雾', { tw: '規劃路線時淡化迷霧', en: 'Fade fog while planning', de: 'Nebel beim Planen abschwächen', ja: 'ルート作成中は霧を薄くする', ko: '경로 계획 중 안개 옅게 표시' }],
  ['未探索路段高亮', { tw: '醒目顯示未探索路段', en: 'Highlight unexplored sections', de: 'Unerkundete Abschnitte hervorheben', ja: '未探索の区間を強調', ko: '미탐색 구간 강조' }],
  ['本次新增探索高亮', { tw: '醒目顯示本次新探索的區域', en: 'Highlight new areas this session', de: 'Neue Gebiete dieser Tour markieren', ja: '今回の新規探索エリアを強調', ko: '이번에 새로 탐색한 영역 강조' }],
  ['地图显示', { tw: '地圖顯示', en: 'Map display', de: 'Kartenanzeige', ja: '地図表示', ko: '지도 표시' }],
  ['定位精度圆圈', { tw: '定位精度圓圈', en: 'Accuracy circle', de: 'Genauigkeitskreis', ja: '位置精度の円', ko: '위치 정확도 원' }],
  ['仅误差超过 {0} 时', { tw: '僅誤差超過 {0} 時', en: 'Above {0}', de: 'Über {0}', ja: '誤差{0}超のみ', ko: '{0} 초과 시만' }],
  ['显示', { tw: '顯示', en: 'Show', de: 'Anzeigen', ja: '表示', ko: '표시' }],
  ['隐藏', { tw: '隱藏', en: 'Hide', de: 'Ausblenden', ja: '非表示', ko: '숨기기' }],
  ['地图文字大小', { tw: '地圖文字大小', en: 'Map text size', de: 'Kartenschriftgröße', ja: '地図の文字サイズ', ko: '지도 글자 크기' }],
  ['小', { tw: '小', en: 'Small', de: 'Klein', ja: '小', ko: '작게' }],
  ['标准', { tw: '標準', en: 'Standard', de: 'Standard', ja: '標準', ko: '표준' }],
  ['大', { tw: '大', en: 'Large', de: 'Groß', ja: '大', ko: '크게' }],
  ['地图比例尺', { tw: '地圖比例尺', en: 'Map scale', de: 'Maßstabsleiste', ja: '縮尺バー', ko: '지도 축척' }],
  ['底图细节', { tw: '底圖細節', en: 'Map details', de: 'Kartendetails', ja: '地図の詳細', ko: '지도 세부 정보' }],
  ['建筑物', { tw: '建築物', en: 'Buildings', de: 'Gebäude', ja: '建物', ko: '건물' }],
  ['水域增强', { tw: '強調水域', en: 'Emphasize water', de: 'Gewässer hervorheben', ja: '水域を強調', ko: '수역 강조' }],
  ['公园与绿地增强', { tw: '強調公園與綠地', en: 'Emphasize parks and green spaces', de: 'Parks und Grünflächen hervorheben', ja: '公園と緑地を強調', ko: '공원 및 녹지 강조' }],
  ['行政区边界', { tw: '行政區邊界', en: 'Administrative boundaries', de: 'Verwaltungsgrenzen', ja: '行政区域の境界', ko: '행정 구역 경계' }],
  ['卫星地图路网', { tw: '衛星地圖路網', en: 'Roads on satellite imagery', de: 'Straßennetz auf Satellitenbildern', ja: '衛星写真に道路を表示', ko: '위성 지도에 도로 표시' }],
  ['道路与铁路增强', { tw: '道路與鐵路增強', en: 'Road and rail highlights', de: 'Straßen und Bahnstrecken hervorheben', ja: '道路と鉄道の強調表示', ko: '도로 및 철도 강조' }],
  ['高速公路与快速路', { tw: '高速公路與快速道路', en: 'Freeways and expressways', de: 'Autobahnen und Schnellstraßen', ja: '高速道路・都市高速', ko: '고속도로 및 도시고속화도로' }],
  ['国道', { tw: '國道', en: 'National roads', de: 'Nationalstraßen', ja: '国道', ko: '국도' }],
  ['省道', { tw: '省道', en: 'Provincial roads', de: 'Provinzstraßen', ja: '省道', ko: '성도' }],
  ['操作', { tw: '操作', en: 'Tools', de: 'Werkzeuge', ja: 'ツール', ko: '도구' }],
  ['探索', { tw: '探索', en: 'Explore', de: 'Erkunden', ja: '探索', ko: '탐색' }],
  ['定位', { tw: '定位', en: 'Location', de: 'Standort', ja: '位置情報', ko: '위치' }],
  ['跟随系统', { tw: '跟隨系統', en: 'System', de: 'System', ja: 'システム', ko: '시스템' }],
  ['本级放大', { tw: '本級放大', en: 'Zoomed', de: 'Vergrößert', ja: 'レベル拡大', ko: '단계 확대' }],
  ['未定位', { tw: '未定位', en: 'No fix', de: 'Kein Signal', ja: '未測位', ko: '위치 미확인' }],
  ['自动', { tw: '自動', en: 'Auto', de: 'Auto', ja: '自動', ko: '자동' }],
  ['识别中', { tw: '辨識中', en: 'Detecting', de: 'Suche läuft', ja: '判定中', ko: '감지 중' }],
  ['无法调整屏幕常亮状态。', {
    tw: '無法調整螢幕恆亮狀態。',
    en: 'Couldn’t change the screen timeout.',
    de: 'Bildschirm-Timeout konnte nicht geändert werden.',
    ja: '画面の常時点灯を変更できません。',
    ko: '화면 켜짐 유지 설정을 변경할 수 없습니다.'
  }],
  ['无法打开本机探索数据，请检查可用空间后重新打开。', {
    tw: '無法開啟本機探索資料，請檢查可用空間後重新開啟。',
    en: 'Couldn’t open local exploration data. Check free space and reopen the app.',
    de: 'Lokale Erkundungsdaten konnten nicht geöffnet werden. Prüfe den freien Speicher und starte die App neu.',
    ja: '端末の探索データを開けません。空き容量を確認してアプリを開き直してください。',
    ko: '기기의 탐색 데이터를 열 수 없습니다. 저장 공간을 확인하고 앱을 다시 여세요.'
  }],
  ['无法保存语言设置。', {
    tw: '無法儲存語言設定。',
    en: 'Couldn’t save your language preference.',
    de: 'Sprachauswahl konnte nicht gespeichert werden.',
    ja: '言語設定を保存できません。',
    ko: '언어 설정을 저장할 수 없습니다.'
  }],
  ['无法应用外观设置。', {
    tw: '無法套用外觀設定。',
    en: 'Couldn’t apply the appearance setting.',
    de: 'Darstellung konnte nicht angewendet werden.',
    ja: '外観設定を適用できません。',
    ko: '화면 모드 설정을 적용할 수 없습니다.'
  }],
  ['已切换至「{0}」', { tw: '已切換至「{0}」', en: 'Switched to “{0}”', de: 'Zu „{0}“ gewechselt', ja: '「{0}」に切り替えました', ko: '‘{0}’(으)로 전환했습니다' }],
  ['无法保存 Wi-Fi 设置。', {
    tw: '無法儲存 Wi-Fi 設定。',
    en: 'Couldn’t save Wi-Fi settings.',
    de: 'WLAN-Einstellungen konnten nicht gespeichert werden.',
    ja: 'Wi-Fi 設定を保存できません。',
    ko: 'Wi-Fi 설정을 저장할 수 없습니다.'
  }],
  ['记录键触感设置仅本次生效。', {
    tw: '記錄鍵觸覺回饋設定僅本次有效。',
    en: 'Record button haptics will only apply until the app closes.',
    de: 'Die Einstellung zur Vibration der Aufnahmetaste gilt nur bis zum Schließen der App.',
    ja: '記録ボタンの触覚設定はアプリを閉じるまで有効です。',
    ko: '기록 버튼 햅틱 설정은 앱을 닫을 때까지만 유지됩니다.'
  }],
  ['无法保存屏幕常亮设置。', {
    tw: '無法儲存螢幕恆亮設定。',
    en: 'Couldn’t save the screen setting.',
    de: 'Bildschirmeinstellung konnte nicht gespeichert werden.',
    ja: '画面の常時点灯設定を保存できません。',
    ko: '화면 켜짐 유지 설정을 저장할 수 없습니다.'
  }],
  ['无法持续更新当前位置，请检查定位权限。', {
    tw: '無法持續更新目前位置，請檢查定位權限。',
    en: 'Can’t keep updating your location. Check location permissions.',
    de: 'Standortaktualisierung nicht möglich. Prüfe die Standortberechtigungen.',
    ja: '位置情報を更新できません。位置情報の権限を確認してください。',
    ko: '위치를 계속 업데이트할 수 없습니다. 위치 권한을 확인하세요.'
  }],
  ['仅前台记录，离开应用后已中断。', {
    tw: '僅前景記錄，離開應用程式後已中斷。',
    en: 'Foreground recording stopped when you left the app.',
    de: 'Die Aufzeichnung im Vordergrund wurde beim Verlassen der App beendet.',
    ja: 'フォアグラウンドでのみ記録するため、アプリを離れると中断されます。',
    ko: '앱이 화면에 있을 때만 기록할 수 있어 앱을 벗어나자 기록이 중단되었습니다.'
  }],
  ['定位已关闭', { tw: '定位已關閉', en: 'Location off', de: 'Standort aus', ja: '位置情報がオフ', ko: '위치 꺼짐' }],
  ['精确位置未授权', { tw: '精確位置未授權', en: 'Precise access off', de: 'Genauer Standort aus', ja: '正確な位置情報が未許可', ko: '정확한 위치 미허용' }],
  ['定位已暂停', { tw: '定位已暫停', en: 'Location paused', de: 'Ortung pausiert', ja: '測位を一時停止中', ko: '위치 확인 일시 중지' }],
  ['{0} 秒', { tw: '{0} 秒', en: '{0} s', de: '{0} s', ja: '{0} 秒', ko: '{0}초' }],
  ['已升至 {0} 级', { tw: '已升至 {0} 級', en: 'Reached level {0}', de: 'Stufe {0} erreicht', ja: 'レベル {0} に上がりました', ko: '레벨 {0} 달성' }],
  ['已连接指定 Wi-Fi，记录已暂停', {
    tw: '已連上指定的 Wi-Fi，記錄已暫停',
    en: 'Recording paused on a listed Wi-Fi network',
    de: 'Aufzeichnung wegen eines gespeicherten WLANs pausiert',
    ja: '指定の Wi-Fi に接続したため記録を一時停止中',
    ko: '지정한 Wi-Fi에 연결되어 기록이 일시 중지되었습니다'
  }],
  ['已恢复记录', { tw: '已恢復記錄', en: 'Recording resumed', de: 'Aufzeichnung fortgesetzt', ja: '記録を再開しました', ko: '기록을 재개했습니다' }],
  ['正在等待精准定位，恢复后从新位置继续。', {
    tw: '正在等待精準定位，恢復後從新位置繼續。',
    en: 'Waiting for a precise fix. Recording will resume from your new position.',
    de: 'Warten auf genauen Standort. Die Aufzeichnung wird an deiner neuen Position fortgesetzt.',
    ja: '正確な測位を待っています。測位後は新しい場所から記録を再開します。',
    ko: '정확한 위치를 기다리는 중입니다. 새 위치에서 기록을 재개합니다.'
  }],
  ['仅在前台记录，离开应用后会中断。', {
    tw: '僅在前景記錄，離開應用程式後會中斷。',
    en: 'Recording in the foreground only. Leaving the app will interrupt recording.',
    de: 'Aufzeichnung nur im Vordergrund. Sie wird beim Verlassen der App unterbrochen.',
    ja: 'フォアグラウンドでのみ記録中です。アプリを離れると中断されます。',
    ko: '앱이 화면에 있을 때만 기록합니다. 앱을 벗어나면 기록이 중단됩니다.'
  }],
  ['当前无法显示定位标记', {
    tw: '目前無法顯示定位標記',
    en: 'Can’t show your location on the map right now.',
    de: 'Dein Standort kann gerade nicht auf der Karte angezeigt werden.',
    ja: '現在地を表示できません',
    ko: '현재 위치를 표시할 수 없습니다'
  }],
  ['已保存至 {0}。继续后将另起一段。', {
    tw: '已儲存至 {0}。繼續後將另起一段。',
    en: 'Saved through {0}. Resuming will start a new segment.',
    de: 'Bis {0} gespeichert. Beim Fortsetzen beginnt ein neuer Abschnitt.',
    ja: '{0} まで保存しました。再開後は新しい区間になります。',
    ko: '{0}까지 저장했습니다. 재개하면 새 구간에서 시작합니다.'
  }],
  ['上次记录已中断', { tw: '上次記錄已中斷', en: 'Recording interrupted', de: 'Aufzeichnung unterbrochen', ja: '前回の記録が中断されました', ko: '이전 기록이 중단되었습니다' }],
  ['结束本次记录', { tw: '結束本次記錄', en: 'End session', de: 'Sitzung beenden', ja: '記録を終了', ko: '기록 종료' }],
  ['继续记录', { tw: '繼續記錄', en: 'Resume', de: 'Fortsetzen', ja: '記録を再開', ko: '기록 재개' }],
  ['定位暂不可用，请检查系统定位服务与权限。', {
    tw: '定位暫不可用，請檢查系統定位服務與權限。',
    en: 'Location unavailable. Check location services and permissions.',
    de: 'Standort nicht verfügbar. Prüfe die Standortdienste und Berechtigungen.',
    ja: '測位できません。位置情報サービスと権限を確認してください。',
    ko: '위치를 확인할 수 없습니다. 위치 서비스와 권한을 확인하세요.'
  }],
  ['仅在前台记录？', {
    tw: '僅在前景記錄？',
    en: 'Record in foreground only?',
    de: 'Nur im Vordergrund aufzeichnen?',
    ja: 'フォアグラウンドでのみ記録しますか？',
    ko: '앱이 화면에 있을 때만 기록할까요?'
  }],
  ['尚未允许后台定位。锁屏或离开应用后，记录会中断。', {
    tw: '尚未允許背景定位。鎖定螢幕或離開應用程式後，記錄會中斷。',
    en: 'Background location access is off. Locking the screen or leaving the app will interrupt recording.',
    de: 'Der Standortzugriff im Hintergrund ist deaktiviert. Beim Sperren des Bildschirms oder Verlassen der App wird die Aufzeichnung unterbrochen.',
    ja: 'バックグラウンドでの位置情報の使用が許可されていません。画面をロックしたりアプリを離れたりすると記録が中断されます。',
    ko: '백그라운드 위치 권한이 없습니다. 화면을 잠그거나 앱을 벗어나면 기록이 중단됩니다.'
  }],
  ['仅前台记录', { tw: '僅前景記錄', en: 'Foreground only', de: 'Nur im Vordergrund', ja: 'フォアグラウンドのみ', ko: '화면에 있을 때만' }],
  ['已连接指定 Wi-Fi，离开后自动记录', {
    tw: '已連上指定的 Wi-Fi，離開後自動記錄',
    en: 'On a listed Wi-Fi network. Recording will start when you disconnect.',
    de: 'Du bist mit einem gespeicherten WLAN verbunden. Die Aufzeichnung startet, sobald die Verbindung getrennt wird.',
    ja: '指定の Wi-Fi に接続中です。切断後に記録を開始します',
    ko: '지정한 Wi-Fi에 연결되어 있습니다. 연결이 끊기면 자동으로 기록합니다'
  }],
  ['结束记录？', { tw: '結束記錄？', en: 'Stop recording?', de: 'Aufzeichnung beenden?', ja: '記録を終了しますか？', ko: '기록을 종료할까요?' }],
  ['已探索的区域会保存在本机。', {
    tw: '已探索的區域會儲存在本機。',
    en: 'Your explored areas will be saved on this device.',
    de: 'Deine erkundeten Flächen werden auf diesem Gerät gespeichert.',
    ja: '探索済みエリアは端末に保存されます。',
    ko: '탐색한 영역은 이 기기에 저장됩니다.'
  }],
  ['结束记录', { tw: '結束記錄', en: 'Stop recording', de: 'Aufzeichnung beenden', ja: '記録を終了', ko: '기록 종료' }],
  ['开始记录', { tw: '開始記錄', en: 'Start recording', de: 'Aufzeichnung starten', ja: '記録を開始', ko: '기록 시작' }],
  ['精确位置用于消除走过区域的迷雾。允许后台定位后，锁屏或切换应用时也能继续记录。探索数据保存在本机，只有配置备份后才会上传到指定服务器。', {
    tw: '精確位置用於消除走過區域的迷霧。允許背景定位後，鎖定螢幕或切換應用程式時也能繼續記錄。探索資料儲存在本機，只有設定備份後才會上傳到指定伺服器。',
    en: 'Precise location clears fog as you move. Allow background location to keep recording when you lock the screen or switch apps. Exploration data stays on this device unless you set up backups to your server.',
    de: 'Mit deinem genauen Standort lichtet sich der Nebel, wenn du dich bewegst. Erlaube den Standortzugriff im Hintergrund, um auch bei gesperrtem Bildschirm oder in anderen Apps aufzuzeichnen. Deine Daten bleiben auf diesem Gerät, sofern du keine Sicherungen auf deinem Server einrichtest.',
    ja: '正確な位置情報を使って、通った場所の霧を晴らします。バックグラウンドでの測位を許可すると、画面のロック中や他のアプリの使用中も記録できます。探索データは端末に保存され、バックアップを設定した場合のみ指定のサーバーに送信されます。',
    ko: '정확한 위치를 사용해 지나간 곳의 안개를 걷어 냅니다. 백그라운드 위치를 허용하면 화면을 잠그거나 다른 앱을 사용할 때도 기록할 수 있습니다. 탐색 데이터는 기기에 저장되며 백업을 설정한 경우에만 지정한 서버로 전송됩니다.'
  }],
  ['开始', { tw: '開始', en: 'Start', de: 'Starten', ja: '開始', ko: '시작' }],
  ['继续授权', { tw: '繼續授權', en: 'Continue', de: 'Weiter', ja: '続ける', ko: '계속' }],
  ['深色', { tw: '深色', en: 'Dark', de: 'Dunkel', ja: 'ダーク', ko: '다크' }],
  ['浅色', { tw: '淺色', en: 'Light', de: 'Hell', ja: 'ライト', ko: '라이트' }],
  ['无法更改外观，请重试。', {
    tw: '無法更改外觀，請重試。',
    en: 'Couldn’t change appearance. Try again.',
    de: 'Darstellung konnte nicht geändert werden. Versuche es erneut.',
    ja: '外観を変更できません。もう一度お試しください。',
    ko: '화면 모드를 변경할 수 없습니다. 다시 시도하세요.'
  }],
  ['无法保存外观，已恢复原设置。', {
    tw: '無法儲存外觀，已恢復原設定。',
    en: 'Couldn’t save appearance. Previous setting restored.',
    de: 'Darstellung konnte nicht gespeichert werden. Vorherige Einstellung wiederhergestellt.',
    ja: '外観を保存できないため、元の設定に戻しました。',
    ko: '화면 모드를 저장할 수 없어 이전 설정으로 되돌렸습니다.'
  }],
  ['外观仅在本次使用时生效。', {
    tw: '外觀僅在本次使用時生效。',
    en: 'Appearance will only apply until the app closes.',
    de: 'Die Darstellung gilt nur bis zum Schließen der App.',
    ja: '外観設定はアプリを閉じるまで有効です。',
    ko: '화면 모드 설정은 앱을 닫을 때까지만 유지됩니다.'
  }],
  ['探索与定位', { tw: '探索與定位', en: 'Exploration & location', de: 'Erkundung und Standort', ja: '探索と位置情報', ko: '탐색 및 위치' }],
  ['无法开始沿线导航，请重试。', {
    tw: '無法開始沿線導航，請重試。',
    en: 'Couldn’t start navigation. Try again.',
    de: 'Navigation konnte nicht gestartet werden. Versuche es erneut.',
    ja: 'ナビを開始できません。もう一度お試しください。',
    ko: '길 안내를 시작할 수 없습니다. 다시 시도하세요.'
  }],
  ['结束导航和记录？', {
    tw: '結束導航和記錄？',
    en: 'End navigation and recording?',
    de: 'Navigation und Aufzeichnung beenden?',
    ja: 'ナビと記録を終了しますか？',
    ko: '길 안내와 기록을 종료할까요?'
  }],
  ['保存本次探索并返回路线规划。', {
    tw: '儲存本次探索並返回路線規劃。',
    en: 'Save this session and return to route planning.',
    de: 'Sitzung speichern und zur Routenplanung zurückkehren.',
    ja: '今回の探索を保存し、ルート作成に戻ります。',
    ko: '이번 탐색을 저장하고 경로 계획으로 돌아갑니다.'
  }],
  ['结束并保存', { tw: '結束並儲存', en: 'End & save', de: 'Beenden und speichern', ja: '終了して保存', ko: '종료 및 저장' }],
  ['放弃路线？', { tw: '放棄路線？', en: 'Discard route?', de: 'Route verwerfen?', ja: 'ルートを破棄しますか？', ko: '경로를 삭제할까요?' }],
  ['尚未导出或导入的路线将丢失。', {
    tw: '尚未匯出或匯入的路線將遺失。',
    en: 'You’ll lose any route you haven’t exported or imported.',
    de: 'Nicht exportierte oder importierte Routen gehen verloren.',
    ja: '書き出しも読み込みもしていないルートは失われます。',
    ko: '내보내거나 가져오지 않은 경로는 사라집니다.'
  }],
  ['放弃', { tw: '放棄', en: 'Discard', de: 'Verwerfen', ja: '破棄', ko: '버리기' }],
  ['正在计算新增探索', { tw: '正在計算新增探索', en: 'Calculating new area', de: 'Neue Fläche wird berechnet', ja: '追加面積を計算中', ko: '추가 면적 계산 중' }],
  ['正在导出 GPX', { tw: '正在匯出 GPX', en: 'Exporting GPX', de: 'GPX wird exportiert', ja: 'GPX を書き出し中', ko: 'GPX 내보내는 중' }],
  ['无法处理路线，请稍后重试。', {
    tw: '無法處理路線，請稍後重試。',
    en: 'Couldn’t process the route. Try again later.',
    de: 'Route konnte nicht verarbeitet werden. Versuche es später erneut.',
    ja: 'ルートを処理できません。しばらくしてからお試しください。',
    ko: '경로를 처리할 수 없습니다. 잠시 후 다시 시도하세요.'
  }],
  ['导入轨迹', { tw: '匯入軌跡', en: 'Import track', de: 'Spur importieren', ja: '軌跡を読み込む', ko: '이동 경로 가져오기' }],
  ['这条路线已全部探索。', {
    tw: '這條路線已全部探索。',
    en: 'You’ve already explored this entire route.',
    de: 'Du hast diese Route bereits vollständig erkundet.',
    ja: 'このルートはすべて探索済みです。',
    ko: '이 경로는 이미 모두 탐색했습니다.'
  }],
  ['已导出 GPX', { tw: '已匯出 GPX', en: 'GPX exported', de: 'GPX exportiert', ja: 'GPX を書き出しました', ko: 'GPX를 내보냈습니다' }],
  ['无法导出 GPX，请重试。', {
    tw: '無法匯出 GPX，請重試。',
    en: 'Couldn’t export GPX. Try again.',
    de: 'GPX konnte nicht exportiert werden. Versuche es erneut.',
    ja: 'GPX を書き出せません。もう一度お試しください。',
    ko: 'GPX를 내보낼 수 없습니다. 다시 시도하세요.'
  }],
  ['请先结束记录，再编辑轨迹。', {
    tw: '請先結束記錄，再編輯軌跡。',
    en: 'Stop recording before editing tracks.',
    de: 'Beende die Aufzeichnung, bevor du Spuren bearbeitest.',
    ja: '記録を終了してから軌跡を編集してください。',
    ko: '기록을 종료한 후 이동 경로를 편집하세요.'
  }],
  ['还没有可以擦除的轨迹。', {
    tw: '還沒有可以擦除的軌跡。',
    en: 'No tracks to erase yet.',
    de: 'Es gibt noch keine Spuren zum Entfernen.',
    ja: '消去できる軌跡はまだありません。',
    ko: '아직 지울 수 있는 이동 경로가 없습니다.'
  }],
  ['放弃绘制？', { tw: '放棄繪製？', en: 'Discard drawing?', de: 'Zeichnung verwerfen?', ja: '描画を破棄しますか？', ko: '그리기를 취소할까요?' }],
  ['放弃擦除？', { tw: '放棄擦除？', en: 'Discard eraser changes?', de: 'Änderungen am Radierer verwerfen?', ja: '消去を取り消しますか？', ko: '지우기를 취소할까요?' }],
  ['本次编辑不会保存。', {
    tw: '本次編輯不會儲存。',
    en: 'These edits won’t be saved.',
    de: 'Diese Änderungen werden nicht gespeichert.',
    ja: '今回の編集は保存されません。',
    ko: '이번 편집 내용은 저장되지 않습니다.'
  }],
  ['将擦除 {0}，保存后为 {1} 级。', {
    tw: '將擦除 {0}，儲存後為 {1} 級。',
    en: 'Erasing {0} will leave you at level {1}.',
    de: 'Nach dem Entfernen von {0} bist du auf Stufe {1}.',
    ja: '{0} を消去し、保存後はレベル {1} になります。',
    ko: '{0} 지우면 저장 후 레벨이 {1}이 됩니다.'
  }],
  ['将擦除全部已探索区域，等级归零。', {
    tw: '將擦除全部已探索區域，等級歸零。',
    en: 'This will erase all explored areas and reset your level to zero.',
    de: 'Alle erkundeten Flächen werden entfernt und deine Stufe wird auf null zurückgesetzt.',
    ja: '探索済みエリアをすべて消去し、レベルが 0 に戻ります。',
    ko: '탐색한 영역이 모두 지워지고 레벨이 0으로 초기화됩니다.'
  }],
  ['保存擦除结果？', { tw: '儲存擦除結果？', en: 'Save eraser changes?', de: 'Änderungen speichern?', ja: '消去結果を保存しますか？', ko: '지운 내용을 저장할까요?' }],
  ['保存前会创建本机快照，可在「设置 → 存档与备份」中恢复。', {
    tw: '儲存前會建立本機快照，可在「設定 → 存檔與備份」中還原。',
    en: 'A local snapshot will be saved first. Restore it under Settings → Archives & backups.',
    de: 'Zuerst wird ein lokaler Schnappschuss gespeichert. Du kannst ihn unter „Einstellungen → Archive und Sicherungen“ wiederherstellen.',
    ja: '保存前に端末にスナップショットを作成します。「設定 → アーカイブとバックアップ」から復元できます。',
    ko: '저장 전에 기기에 스냅샷을 만듭니다. ‘설정 → 보관 파일 및 백업’에서 복원할 수 있습니다.'
  }],
  ['确认擦除', { tw: '確認擦除', en: 'Erase', de: 'Entfernen', ja: '消去', ko: '지우기' }],
  ['保存失败，请检查存储空间。', {
    tw: '儲存失敗，請檢查儲存空間。',
    en: 'Couldn’t save. Check device storage.',
    de: 'Speichern fehlgeschlagen. Prüfe den Gerätespeicher.',
    ja: '保存できません。空き容量を確認してください。',
    ko: '저장에 실패했습니다. 저장 공간을 확인하세요.'
  }],
  ['已保存，新增 {0}', { tw: '已儲存，新增 {0}', en: 'Saved. Added {0}.', de: 'Gespeichert. {0} hinzugefügt.', ja: '保存しました。{0} 追加', ko: '저장 완료. {0} 추가' }],
  ['已擦除 {0}，可从本机快照恢复', {
    tw: '已擦除 {0}，可從本機快照還原',
    en: 'Erased {0}. You can restore it from a local snapshot.',
    de: '{0} entfernt. Du kannst die Fläche aus einem lokalen Schnappschuss wiederherstellen.',
    ja: '{0} を消去しました。端末内のスナップショットから復元できます',
    ko: '{0} 지웠습니다. 기기의 스냅샷에서 복원할 수 있습니다'
  }],
  ['系统已暂停后台定位，恢复后从新位置继续。', {
    tw: '系統已暫停背景定位，恢復後從新位置繼續。',
    en: 'Background location paused by the system. Recording will resume from your new position.',
    de: 'Das System hat die Ortung im Hintergrund pausiert. Die Aufzeichnung wird an deiner neuen Position fortgesetzt.',
    ja: 'システムがバックグラウンド測位を一時停止しました。再開後は新しい位置から記録します。',
    ko: '시스템이 백그라운드 위치 확인을 일시 중지했습니다. 새 위치에서 기록을 재개합니다.'
  }],

  // Map layers and toolbar
  ['路径粗细，{0}', { tw: '路徑粗細，{0}', en: 'Path width, {0}', de: 'Spurbreite, {0}', ja: '軌跡の太さ、{0}', ko: '경로 굵기, {0}' }],
  ['无法切换底图，请稍后重试。', {
    tw: '無法切換底圖，請稍後重試。',
    en: 'Couldn’t switch maps. Try again later.',
    de: 'Kartenwechsel fehlgeschlagen. Versuche es später erneut.',
    ja: '地図を切り替えられません。しばらくしてからお試しください。',
    ko: '지도를 전환할 수 없습니다. 잠시 후 다시 시도하세요.'
  }],
  ['无法切换实时路况，请稍后重试。', {
    tw: '無法切換即時路況，請稍後重試。',
    en: 'Couldn’t switch live traffic. Try again later.',
    de: 'Verkehrsanzeige konnte nicht geändert werden. Versuche es später erneut.',
    ja: '交通情報の表示を変更できません。しばらくしてからお試しください。',
    ko: '교통 정보 표시를 변경할 수 없습니다. 잠시 후 다시 시도하세요.'
  }],
  ['无法更新地图图层，请稍后重试。', {
    tw: '無法更新地圖圖層，請稍後重試。',
    en: 'Couldn’t update map layers. Try again later.',
    de: 'Kartenebenen konnten nicht aktualisiert werden. Versuche es später erneut.',
    ja: '地図レイヤーを更新できません。しばらくしてからお試しください。',
    ko: '지도 레이어를 업데이트할 수 없습니다. 잠시 후 다시 시도하세요.'
  }],
  ['关闭操作面板', { tw: '關閉操作面板', en: 'Close tools', de: 'Werkzeuge schließen', ja: 'ツールを閉じる', ko: '도구 닫기' }],
  ['完成', { tw: '完成', en: 'Done', de: 'Fertig', ja: '完了', ko: '완료' }],
  ['请先结束记录', { tw: '請先結束記錄', en: 'Stop recording first', de: 'Erst Aufzeichnung beenden', ja: '先に記録を終了してください', ko: '먼저 기록을 종료하세요' }],
  ['请先结束记录，再编辑路线。', {
    tw: '請先結束記錄，再編輯路線。',
    en: 'Stop recording before editing a route.',
    de: 'Beende die Aufzeichnung, bevor du eine Route bearbeitest.',
    ja: '記録を終了してからルートを編集してください。',
    ko: '기록을 종료한 후 경로를 편집하세요.'
  }],
  ['路线规划', { tw: '路線規劃', en: 'Plan route', de: 'Route planen', ja: 'ルート作成', ko: '경로 계획' }],
  ['点选起终点和途经点', {
    tw: '點選起終點和途經點',
    en: 'Choose a start, destination and waypoints',
    de: 'Start, Ziel und Zwischenziele wählen',
    ja: '出発地・目的地・経由地を選択',
    ko: '출발지, 목적지 및 경유지 선택'
  }],
  ['徒手绘制或逐点连线', {
    tw: '徒手繪製或逐點連線',
    en: 'Draw freehand or connect points',
    de: 'Freihändig zeichnen oder Punkte verbinden',
    ja: 'フリーハンドまたは点を結んで描画',
    ko: '자유롭게 그리거나 점을 연결'
  }],
  ['点选单格或连续涂抹', {
    tw: '點選單格或連續塗抹',
    en: 'Erase a single cell or use the brush',
    de: 'Ein Feld entfernen oder den Pinsel verwenden',
    ja: 'マスを選ぶか、なぞって消去',
    ko: '한 칸을 선택하거나 문질러 지우기'
  }],
  ['还没有可擦除的轨迹', { tw: '還沒有可擦除的軌跡', en: 'No tracks to erase yet', de: 'Noch keine Spuren zum Entfernen', ja: '消去できる軌跡はありません', ko: '지울 수 있는 경로가 없습니다' }],
  ['黑雾', { tw: '黑霧', en: 'Black', de: 'Schwarz', ja: '黒い霧', ko: '검은 안개' }],
  ['浓黑雾', { tw: '濃黑霧', en: 'Dense black', de: 'Dichtes Schwarz', ja: '濃い黒霧', ko: '짙은 검은 안개' }],
  ['白雾', { tw: '白霧', en: 'White', de: 'Weiß', ja: '白い霧', ko: '흰 안개' }],
  ['浓白雾', { tw: '濃白霧', en: 'Dense white', de: 'Dichtes Weiß', ja: '濃い白霧', ko: '짙은 흰 안개' }],
  ['路径粗细', { tw: '路徑粗細', en: 'Path width', de: 'Spurbreite', ja: '軌跡の太さ', ko: '경로 굵기' }],
  ['细', { tw: '細', en: 'Thin', de: 'Schmal', ja: '細', ko: '얇게' }],
  ['中', { tw: '中', en: 'Medium', de: 'Mittel', ja: '中', ko: '보통' }],
  ['粗', { tw: '粗', en: 'Thick', de: 'Breit', ja: '太', ko: '굵게' }],
  ['标准地图', { tw: '標準地圖', en: 'Standard', de: 'Standard', ja: '標準地図', ko: '일반 지도' }],
  ['卫星地图', { tw: '衛星地圖', en: 'Satellite', de: 'Satellit', ja: '衛星写真', ko: '위성 지도' }],
  ['实时路况', { tw: '即時路況', en: 'Traffic', de: 'Verkehr', ja: '交通情報', ko: '교통 정보' }],
  ['地铁与铁路', { tw: '捷運與鐵路', en: 'Rail', de: 'Bahn', ja: '地下鉄・鉄道', ko: '지하철·철도' }],
  ['道路名称', { tw: '道路名稱', en: 'Road names', de: 'Straßennamen', ja: '道路名', ko: '도로명' }],
  ['无法保存底栏显示偏好。', {
    tw: '無法儲存底部工具列顯示偏好。',
    en: 'Couldn’t save the toolbar preference.',
    de: 'Einstellung der Symbolleiste konnte nicht gespeichert werden.',
    ja: '下部バーの表示設定を保存できません。',
    ko: '하단 표시줄 설정을 저장할 수 없습니다.'
  }],
  ['底栏显示{0}，{1}', {
    tw: '底部工具列顯示{0}，{1}',
    en: 'Show {0} in the toolbar, {1}',
    de: '{0} in der Symbolleiste anzeigen, {1}',
    ja: '下部バーに{0}を表示、{1}',
    ko: '하단에 {0} 표시, {1}'
  }],
  ['探索详情', { tw: '探索詳情', en: 'Details', de: 'Details', ja: '探索の詳細', ko: '탐색 세부 정보' }],
  ['覆盖率', { tw: '覆蓋率', en: 'Coverage', de: 'Abdeckung', ja: '探索率', ko: '탐색률' }],
  ['数据库', { tw: '資料庫', en: 'Databases', de: 'Datenbanken', ja: 'データベース', ko: '데이터베이스' }],
  ['当前数据库，{0}', { tw: '目前資料庫，{0}', en: 'Current database, {0}', de: 'Aktuelle Datenbank, {0}', ja: '現在のデータベース、{0}', ko: '현재 데이터베이스, {0}' }],
  ['切换或管理数据库', {
    tw: '切換或管理資料庫',
    en: 'Switch or manage databases',
    de: 'Datenbanken wechseln oder verwalten',
    ja: 'データベースの切り替えと管理',
    ko: '데이터베이스 전환 및 관리'
  }],
  ['Wi-Fi 已暂停记录', {
    tw: 'Wi-Fi 已暫停記錄',
    en: 'Recording paused by Wi-Fi',
    de: 'Aufzeichnung wegen WLAN pausiert',
    ja: 'Wi-Fi で記録を一時停止中',
    ko: 'Wi-Fi로 기록 일시 중지'
  }],
  ['后台记录已开启', { tw: '背景記錄已開啟', en: 'Background recording on', de: 'Hintergrundaufzeichnung ein', ja: 'バックグラウンド記録オン', ko: '백그라운드 기록 켜짐' }],
  ['后台记录未开启', { tw: '背景記錄未開啟', en: 'Background recording off', de: 'Hintergrundaufzeichnung aus', ja: 'バックグラウンド記録オフ', ko: '백그라운드 기록 꺼짐' }],
  ['后台定位已授权', { tw: '背景定位已授權', en: 'Background location allowed', de: 'Ortung im Hintergrund erlaubt', ja: 'バックグラウンド測位を許可済み', ko: '백그라운드 위치 허용됨' }],
  ['后台定位未授权', { tw: '背景定位未授權', en: 'Background location denied', de: 'Ortung im Hintergrund verweigert', ja: 'バックグラウンド測位が未許可', ko: '백그라운드 위치 미허용' }],
  ['仅卫星定位', { tw: '僅衛星定位', en: 'Satellite only', de: 'Nur Satelliten', ja: '衛星測位のみ', ko: '위성 위치만' }],
  ['综合定位', { tw: '綜合定位', en: 'All location sources', de: 'Alle Standortquellen', ja: '複合測位', ko: '통합 위치' }],
  ['{0}记录模式', { tw: '{0}記錄模式', en: '{0} recording mode', de: 'Aufzeichnungsmodus {0}', ja: '{0}記録モード', ko: '{0} 기록 모드' }],
  ['，', { tw: '，', en: ', ', de: ', ', ja: '、', ko: ', ' }],
  ['无法保存记录模式。', {
    tw: '無法儲存記錄模式。',
    en: 'Couldn’t save recording mode.',
    de: 'Aufzeichnungsmodus konnte nicht gespeichert werden.',
    ja: '記録モードを保存できません。',
    ko: '기록 모드를 저장할 수 없습니다.'
  }],
  ['未授权', { tw: '未授權', en: 'Denied', de: 'Verweigert', ja: '未許可', ko: '미허용' }],
  ['高速', { tw: '高速', en: 'Fast', de: 'Schnell', ja: '高速', ko: '고속' }],
  ['暂停', { tw: '暫停', en: 'Paused', de: 'Pausiert', ja: '一時停止', ko: '일시 중지' }],
  ['后台', { tw: '背景', en: 'Background', de: 'Hintergrund', ja: 'バックグラウンド', ko: '백그라운드' }],
  ['卫星', { tw: '衛星', en: 'Satellite', de: 'Satellit', ja: '衛星', ko: '위성' }],
  ['，卫星 {0}', { tw: '，衛星 {0}', en: ', satellites {0}', de: ', Satelliten {0}', ja: '、衛星 {0}', ko: ', 위성 {0}' }],
  ['，平均载噪比 {0}', { tw: '，平均載噪比 {0}', en: ', mean C/N₀ {0}', de: ', mittleres C/N₀ {0}', ja: '、平均 C/N₀ {0}', ko: ', 평균 C/N₀ {0}' }],
  ['查看定位与后台记录详情', {
    tw: '檢視定位與背景記錄詳情',
    en: 'View location and background recording details',
    de: 'Details zu Standort und Hintergrundaufzeichnung anzeigen',
    ja: '位置情報とバックグラウンド記録の詳細を表示',
    ko: '위치 및 백그라운드 기록 세부 정보 보기'
  }],
  ['常规', { tw: '一般', en: 'Normal', de: 'Normal', ja: '通常', ko: '일반' }],
  ['展开工具栏', { tw: '展開工具列', en: 'Expand toolbar', de: 'Symbolleiste ausklappen', ja: 'ツールバーを展開', ko: '도구 모음 펼치기' }],
  ['收起工具栏', { tw: '收起工具列', en: 'Collapse toolbar', de: 'Symbolleiste einklappen', ja: 'ツールバーを折りたたむ', ko: '도구 모음 접기' }],
  ['{0}，等级 {1}，本级进度 {2}，{3} {4}', {
    tw: '{0}，等級 {1}，本級進度 {2}，{3} {4}',
    en: '{0}, level {1}, {2} complete, {3} {4}',
    de: '{0}, Stufe {1}, {2} erreicht, {3} {4}',
    ja: '{0}、レベル {1}、進捗 {2}、{3} {4}',
    ko: '{0}, 레벨 {1}, 진행률 {2}, {3} {4}'
  }],
  ['仅等级', { tw: '僅等級', en: 'Level only', de: 'Nur Stufe', ja: 'レベルのみ', ko: '레벨만' }],
  ['查看探索摘要、切换数据库或底栏指标', {
    tw: '檢視探索摘要、切換資料庫或底部工具列指標',
    en: 'View exploration summary, switch databases or change the toolbar metric',
    de: 'Erkundungsübersicht öffnen, Datenbank wechseln oder Anzeige der Symbolleiste ändern',
    ja: '探索の概要を表示、データベースや下部バーの指標を切り替え',
    ko: '탐색 요약 보기, 데이터베이스 또는 하단 지표 변경'
  }],
  ['，本次新增 {0}，记录时长 {1}', {
    tw: '，本次新增 {0}，記錄時間 {1}',
    en: ', gained {0} in {1}',
    de: ', {0} in {1} hinzugewonnen',
    ja: '、今回の追加 {0}、記録時間 {1}',
    ko: ', 이번에 추가된 면적 {0}, 기록 시간 {1}'
  }],
  ['{0} 平方米', { tw: '{0} 平方公尺', en: '{0} square meters', de: '{0} Quadratmeter', ja: '{0} 平方メートル', ko: '{0}제곱미터' }],
  ['{0} 平方英尺', { tw: '{0} 平方英呎', en: '{0} square feet', de: '{0} Quadratfuß', ja: '{0} 平方フィート', ko: '{0}제곱피트' }],
  ['查看定位精度、卫星信号和后台权限，切换记录模式', {
    tw: '檢視定位精度、衛星訊號和背景權限，切換記錄模式',
    en: 'View accuracy, satellite signal and background access, or switch recording mode',
    de: 'Genauigkeit, Satellitensignal und Hintergrundzugriff prüfen oder Aufzeichnungsmodus wechseln',
    ja: '測位精度、衛星信号、バックグラウンド権限の確認と記録モードの変更',
    ko: '위치 정확도, 위성 신호 및 백그라운드 권한 확인, 기록 모드 변경'
  }],
  ['停止跟随并隐藏位置', {
    tw: '停止跟隨並隱藏位置',
    en: 'Stop following and hide location',
    de: 'Folgen beenden und Standort ausblenden',
    ja: '追従を止めて現在地を非表示',
    ko: '위치 추적 중지 및 현재 위치 숨기기'
  }],
  ['跟随当前位置', { tw: '跟隨目前位置', en: 'Follow my location', de: 'Meinem Standort folgen', ja: '現在地を追従', ko: '현재 위치 따라가기' }],
  ['地图，收起工具栏', { tw: '地圖，收起工具列', en: 'Map, collapse toolbar', de: 'Karte, Symbolleiste einklappen', ja: '地図、ツールバーを折りたたむ', ko: '지도, 도구 모음 접기' }],
  ['设置', { tw: '設定', en: 'Settings', de: 'Einstellungen', ja: '設定', ko: '설정' }],

  // Location and session details
  ['无法保存进度环样式。', {
    tw: '無法儲存進度環樣式。',
    en: 'Couldn’t save progress ring style.',
    de: 'Stil des Fortschrittsrings konnte nicht gespeichert werden.',
    ja: '進捗リングの設定を保存できません。',
    ko: '진행 링 설정을 저장할 수 없습니다.'
  }],
  ['无法更改定位来源。', {
    tw: '無法更改定位來源。',
    en: 'Couldn’t change location source.',
    de: 'Standortquelle konnte nicht geändert werden.',
    ja: '測位方法を変更できません。',
    ko: '위치 정보를 가져올 방식을 변경할 수 없습니다.'
  }],
  ['再探索 {0} 升至 {1} 级', { tw: '再探索 {0} 升至 {1} 級', en: '{0} to level {1}', de: 'Noch {0} bis Stufe {1}', ja: 'あと {0} でレベル {1}', ko: '{0} 더 탐색하면 레벨 {1}' }],
  ['本次记录', { tw: '本次記錄', en: 'This session', de: 'Diese Sitzung', ja: '今回の記録', ko: '이번 기록' }],
  ['上次记录', { tw: '上次記錄', en: 'Last session', de: 'Letzte Sitzung', ja: '前回の記録', ko: '이전 기록' }],
  ['新增面积', { tw: '新增面積', en: 'Area added', de: 'Neue Fläche', ja: '追加面積', ko: '추가 면적' }],
  ['记录时长', { tw: '記錄時間', en: 'Duration', de: 'Dauer', ja: '記録時間', ko: '기록 시간' }],
  ['长按地图底部的记录键开始探索，或在「设置 → 存档与备份」中导入 FWSS 或 VRSS。', {
    tw: '長按地圖底部的記錄鍵開始探索，或在「設定 → 存檔與備份」中匯入 FWSS 或 VRSS。',
    en: 'Press and hold the record button on the map to start exploring, or import FWSS or VRSS under Settings → Archives & backups.',
    de: 'Halte die Aufnahmetaste auf der Karte gedrückt oder importiere eine FWSS- oder VRSS-Datei unter „Einstellungen → Archive und Sicherungen“.',
    ja: '地図下部の記録ボタンを長押しして探索を始めるか、「設定 → アーカイブとバックアップ」から FWSS または VRSS を読み込んでください。',
    ko: '지도 하단의 기록 버튼을 길게 눌러 탐색을 시작하거나 ‘설정 → 보관 파일 및 백업’에서 FWSS 또는 VRSS를 가져오세요.'
  }],
  ['已中断', { tw: '已中斷', en: 'Interrupted', de: 'Unterbrochen', ja: '中断', ko: '중단됨' }],
  ['Wi-Fi 暂停', { tw: 'Wi-Fi 暫停', en: 'Wi-Fi pause', de: 'WLAN-Pause', ja: 'Wi-Fi で一時停止', ko: 'Wi-Fi 일시 중지' }],
  ['系统暂停', { tw: '系統暫停', en: 'System pause', de: 'Systempause', ja: 'システムにより一時停止', ko: '시스템 일시 중지' }],
  ['后台运行中', { tw: '背景執行中', en: 'Background', de: 'Hintergrund', ja: 'バックグラウンド実行中', ko: '백그라운드 실행 중' }],
  ['仅限前台', { tw: '僅限前景', en: 'Foreground', de: 'Vordergrund', ja: 'フォアグラウンドのみ', ko: '포그라운드만' }],
  ['暂时无法显示断点位置。', {
    tw: '暫時無法顯示斷點位置。',
    en: 'Can’t show the gap location right now.',
    de: 'Position der Lücke kann gerade nicht angezeigt werden.',
    ja: '途切れた位置を表示できません。',
    ko: '경로가 끊긴 위치를 표시할 수 없습니다.'
  }],
  ['网络', { tw: '網路', en: 'Network', de: 'Netzwerk', ja: 'ネットワーク', ko: '네트워크' }],
  ['其他', { tw: '其他', en: 'Other', de: 'Sonstige', ja: 'その他', ko: '기타' }],
  ['卫星定位', { tw: '衛星定位', en: 'Satellite', de: 'Satellit', ja: '衛星測位', ko: '위성 위치' }],
  ['网络定位', { tw: '網路定位', en: 'Network', de: 'Netzwerk', ja: 'ネットワーク測位', ko: '네트워크 위치' }],
  ['室内', { tw: '室內', en: 'Indoor', de: 'Innenraum', ja: '屋内', ko: '실내' }],
  ['室内定位', { tw: '室內定位', en: 'Indoor', de: 'Innenraum', ja: '屋内測位', ko: '실내 위치' }],
  ['来源未知', { tw: '來源未知', en: 'Unknown source', de: 'Unbekannte Quelle', ja: '測位元不明', ko: '출처 알 수 없음' }],
  ['经度 / 纬度', { tw: '經度 / 緯度', en: 'Lon / Lat', de: 'Länge / Breite', ja: '経度 / 緯度', ko: '경도 / 위도' }],
  ['可见卫星', { tw: '可見衛星', en: 'Visible', de: 'Sichtbar', ja: '可視衛星', ko: '보이는 위성' }],
  ['参与 / 可见', { tw: '參與 / 可見', en: 'Used / visible', de: 'Genutzt / sichtbar', ja: '使用中 / 可視', ko: '사용 중 / 보임' }],
  ['平均载噪比', { tw: '平均載噪比', en: 'Avg. C/N₀', de: 'Ø C/N₀', ja: '平均 C/N₀', ko: '평균 C/N₀' }],
  ['缺少卫星明细', { tw: '缺少衛星明細', en: 'No satellite details', de: 'Keine Satellitendaten', ja: '衛星の詳細なし', ko: '위성 세부 정보 없음' }],
  ['未搜到卫星', { tw: '找不到衛星', en: 'No satellites found', de: 'Keine Satelliten gefunden', ja: '衛星が見つかりません', ko: '위성을 찾지 못했습니다' }],
  ['等待卫星数据', { tw: '等待衛星資料', en: 'Waiting for satellites', de: 'Warten auf Satelliten', ja: '衛星データを待機中', ko: '위성 데이터 대기 중' }],
  ['最近有效点', { tw: '最近有效點', en: 'Last fix', de: 'Letzte Ortung', ja: '最終測位', ko: '마지막 유효 위치' }],
  ['距上次打点', { tw: '距上次定位', en: 'Since last fix', de: 'Seit letzter Ortung', ja: '前回からの時間', ko: '마지막 위치 이후' }],
  ['断轨次数', { tw: '斷軌次數', en: 'Gaps', de: 'Lücken', ja: '途切れた回数', ko: '끊긴 횟수' }],
  ['等待有效定位 · {0}', { tw: '等待有效定位 · {0}', en: 'Waiting for a fix · {0}', de: 'Warten auf Ortung · {0}', ja: '測位を待機中 · {0}', ko: '위치 대기 중 · {0}' }],
  ['未收到定位点', { tw: '未收到定位點', en: 'No location fixes yet', de: 'Noch keine Ortung', ja: 'まだ測位されていません', ko: '아직 위치를 받지 못했습니다' }],
  ['有效率', { tw: '有效率', en: 'Valid fixes', de: 'Gültige Ortungen', ja: '有効率', ko: '유효 비율' }],
  ['过滤 / 总点数', { tw: '過濾 / 總點數', en: 'Filtered / total', de: 'Gefiltert / gesamt', ja: '除外 / 全測位点', ko: '제외 / 전체' }],
  ['断轨总时长', { tw: '斷軌總時間', en: 'Time in gaps', de: 'Dauer der Lücken', ja: '中断時間の合計', ko: '총 중단 시간' }],
  ['最近过滤', { tw: '最近過濾', en: 'Last rejection', de: 'Zuletzt verworfen', ja: '直近の除外理由', ko: '최근 제외 사유' }],
  ['断开处', { tw: '中斷處', en: 'Lost', de: 'Verloren', ja: '中断地点', ko: '끊긴 지점' }],
  ['恢复处', { tw: '恢復處', en: 'Found', de: 'Gefunden', ja: '再開地点', ko: '재개 지점' }],
  ['系统定位', { tw: '系統定位', en: 'Location', de: 'Standort', ja: '位置情報サービス', ko: '시스템 위치' }],
  ['已开启', { tw: '已開啟', en: 'On', de: 'Ein', ja: 'オン', ko: '켜짐' }],
  ['已关闭', { tw: '已關閉', en: 'Off', de: 'Aus', ja: 'オフ', ko: '꺼짐' }],
  ['精确位置', { tw: '精確位置', en: 'Precise', de: 'Genau', ja: '正確な位置情報', ko: '정확한 위치' }],
  ['已授权', { tw: '已授權', en: 'Allowed', de: 'Erlaubt', ja: '許可済み', ko: '허용됨' }],
  ['后台定位', { tw: '背景定位', en: 'Background', de: 'Hintergrund', ja: 'バックグラウンド測位', ko: '백그라운드 위치' }],
  ['管理定位权限', { tw: '管理定位權限', en: 'Permissions', de: 'Berechtigungen', ja: '位置情報の権限を管理', ko: '위치 권한 관리' }],
  ['处理中断的记录', { tw: '處理中斷的記錄', en: 'Review session', de: 'Sitzung ansehen', ja: '中断した記録を確認', ko: '중단된 기록 확인' }],
  ['已恢复，可手动移动地图查看', {
    tw: '已還原，可移動地圖檢視',
    en: 'Restored. Pan the map to see the area.',
    de: 'Wiederhergestellt. Verschiebe die Karte, um die Fläche zu sehen.',
    ja: '復元しました。地図を移動して確認できます',
    ko: '복원했습니다. 지도를 이동해 확인하세요'
  }],

  // Privacy and app information
  ['Wi-Fi 自动暂停', { tw: 'Wi-Fi 自動暫停', en: 'Wi-Fi auto-pause', de: 'WLAN-Pause', ja: 'Wi-Fi で自動停止', ko: 'Wi-Fi 자동 일시 중지' }],
  ['数据与隐私', { tw: '資料與隱私', en: 'Data & privacy', de: 'Daten und Datenschutz', ja: 'データとプライバシー', ko: '데이터 및 개인정보' }],
  ['本机保存探索格、上次地图视野和恢复记录需要的状态。结束记录后不保留逐点轨迹。', {
    tw: '本機儲存探索格、上次地圖範圍和恢復記錄需要的狀態。結束記錄後不保留逐點軌跡。',
    en: 'This device stores explored cells, your last map view and the information needed to resume recording. Individual track points are discarded when recording ends.',
    de: 'Auf diesem Gerät werden erkundete Felder, die letzte Kartenansicht und Angaben zum Fortsetzen der Aufzeichnung gespeichert. Einzelne Spurpunkte werden nach der Aufzeichnung verworfen.',
    ja: '探索済みのマス、前回の地図表示、記録の再開に必要な情報を端末に保存します。記録終了後は個々の測位点を保持しません。',
    ko: '탐색한 칸, 마지막 지도 화면, 기록 재개에 필요한 상태를 기기에 저장합니다. 기록 종료 후에는 개별 경로 지점을 보관하지 않습니다.'
  }],
  ['Wi-Fi 自动暂停仅在本机匹配已连接网络的名称。卫星信息和定位详情不会写入存档。', {
    tw: 'Wi-Fi 自動暫停僅在本機比對已連線網路的名稱。衛星資訊和定位詳情不會寫入存檔。',
    en: 'Wi-Fi auto-pause checks the connected network name on this device. Archives exclude satellite and location details.',
    de: 'Für die WLAN-Pause prüft das Gerät den Namen des verbundenen Netzwerks. Archive enthalten keine Satelliten- oder Ortungsdetails.',
    ja: 'Wi-Fi での自動停止は接続先の名前を端末内で照合します。衛星情報や測位の詳細はアーカイブに含めません。',
    ko: 'Wi-Fi 자동 일시 중지는 기기에서만 연결된 네트워크 이름을 확인합니다. 위성 및 위치 세부 정보는 보관 파일에 포함되지 않습니다.'
  }],
  ['记录期间可查看最近 20 个断轨区间。断点坐标只保留在内存中，结束记录后清除。', {
    tw: '記錄期間可檢視最近 20 個斷軌區間。斷點座標只保留在記憶體中，結束記錄後清除。',
    en: 'You can view the last 20 gaps while recording. Gap coordinates stay in memory and are cleared when recording ends.',
    de: 'Während der Aufzeichnung kannst du die letzten 20 Lücken einsehen. Ihre Koordinaten bleiben im Arbeitsspeicher und werden nach der Aufzeichnung gelöscht.',
    ja: '記録中は直近 20 件の中断区間を確認できます。中断地点の座標はメモリにのみ保持し、記録終了時に消去します。',
    ko: '기록 중에는 최근 경로가 끊긴 구간 20개를 볼 수 있습니다. 해당 좌표는 메모리에만 보관하며 기록이 끝나면 삭제합니다.'
  }],
  ['华为地图服务会加载当前视野内的底图。网络异常时仍可记录有效位置。', {
    tw: '華為地圖服務會載入目前視野內的底圖。網路異常時仍可記錄有效位置。',
    en: 'Huawei Maps loads the visible map area. Recording can continue offline with valid location fixes.',
    de: 'Huawei Maps lädt den sichtbaren Kartenausschnitt. Bei gültiger Ortung kann die Aufzeichnung offline fortgesetzt werden.',
    ja: 'Huawei Maps が表示範囲の地図を読み込みます。オフラインでも測位できれば記録を続けられます。',
    ko: 'Huawei Maps에서 화면에 보이는 지도를 불러옵니다. 오프라인에서도 위치가 유효하면 계속 기록할 수 있습니다.'
  }],
  ['路线规划会将所选地点发给华为地图。查找附近道路还会发送地图中心和周边采样点，探索优先可能发送临时途经点。', {
    tw: '路線規劃會將所選地點傳送給華為地圖。尋找附近道路還會傳送地圖中心和周邊取樣點，探索優先可能傳送臨時途經點。',
    en: 'Route planning sends your selected points to Huawei Maps. Nearby road searches also send the map center and surrounding sample points. Exploration routes may send temporary waypoints.',
    de: 'Zur Routenberechnung werden ausgewählte Punkte an Huawei Maps gesendet. Die Straßensuche sendet auch die Kartenmitte und Punkte in der Nähe. Bei Erkundungsrouten können temporäre Zwischenziele gesendet werden.',
    ja: 'ルート検索では選択した地点を Huawei Maps に送信します。周辺道路の検索では地図の中心と周囲の候補地点も送信します。探索優先では一時的な経由地を送信する場合があります。',
    ko: '경로를 계획할 때 선택한 지점을 Huawei Maps로 전송합니다. 주변 도로를 검색할 때는 지도 중심과 주변 표본 지점도 전송하며, 탐험 우선 경로를 찾을 때는 임시 경유지를 전송할 수 있습니다.'
  }],
  ['沿线导航在本机比对当前位置与路线。只有主动开启记录，实际走过的区域才会消雾。', {
    tw: '沿線導航在本機比對目前位置與路線。只有主動開啟記錄，實際走過的區域才會消霧。',
    en: 'Navigation compares your position with the route on this device. Fog clears along your actual path only when you start recording.',
    de: 'Die Navigation gleicht deine Position auf diesem Gerät mit der Route ab. Erst bei laufender Aufzeichnung lichtet sich der Nebel entlang deines tatsächlichen Wegs.',
    ja: 'ナビでは端末上で現在地とルートを照合します。記録を開始した場合のみ、実際に通った場所の霧が晴れます。',
    ko: '길 안내 중 기기에서 현재 위치와 경로를 비교합니다. 기록을 시작한 경우에만 실제로 지나간 곳의 안개가 걷힙니다.'
  }],
  ['WebDAV 只向你指定的目录上传 FWSS。文件可还原探索区域，请限制目录访问权限。', {
    tw: 'WebDAV 只向你指定的目錄上傳 FWSS。檔案可還原探索區域，請限制目錄存取權限。',
    en: 'WebDAV uploads FWSS files only to the folder you specify. Limit access to that folder because the files reveal explored areas.',
    de: 'WebDAV lädt FWSS-Dateien nur in den gewählten Ordner hoch. Beschränke den Zugriff darauf, da die Dateien deine erkundeten Flächen zeigen.',
    ja: 'WebDAV は指定したフォルダにのみ FWSS をアップロードします。ファイルから探索範囲が分かるため、アクセスを制限してください。',
    ko: 'WebDAV는 지정한 폴더에만 FWSS를 업로드합니다. 파일에서 탐색 영역을 알 수 있으므로 폴더 접근 권한을 제한하세요.'
  }],
  ['管理备份', { tw: '管理備份', en: 'Manage backups', de: 'Sicherungen verwalten', ja: 'バックアップ管理', ko: '백업 관리' }],
  ['关于', { tw: '關於', en: 'About', de: 'Über die App', ja: 'このアプリについて', ko: '앱 정보' }],
  ['版本', { tw: '版本', en: 'Version', de: 'Version', ja: 'バージョン', ko: '버전' }],
  ['开源许可', { tw: '開放原始碼授權', en: 'Open source licenses', de: 'Open-Source-Lizenzen', ja: 'オープンソースライセンス', ko: '오픈소스 라이선스' }],
  ['采用 Apache-2.0 许可证。使用华为地图服务和 Natural Earth 陆地数据。', {
    tw: '採用 Apache-2.0 授權條款。使用華為地圖服務和 Natural Earth 陸地資料。',
    en: 'Licensed under Apache-2.0. Uses Huawei Maps and land data from Natural Earth.',
    de: 'Lizenziert unter Apache-2.0. Verwendet Huawei Maps und Landdaten von Natural Earth.',
    ja: 'Apache-2.0 ライセンスを採用しています。HUAWEI マップと Natural Earth の陸地データを使用しています。',
    ko: 'Apache-2.0 라이선스가 적용됩니다. Huawei 지도와 Natural Earth의 육지 데이터를 사용합니다.'
  }],
  ['暂时无法保存地图视野', {
    tw: '暫時無法儲存地圖範圍',
    en: 'Can’t save the current map view',
    de: 'Kartenansicht kann nicht gespeichert werden',
    ja: '地図の表示範囲を保存できません',
    ko: '지도 화면을 저장할 수 없습니다'
  }],

  // Level and record controls
  ['本次点阵', { tw: '本次點陣', en: 'Session dots', de: 'Tourpunkte', ja: '今回のドット', ko: '이번 기록 점' }],
  ['本级进度 {0}', { tw: '本級進度 {0}', en: 'Level progress {0}', de: 'Stufenfortschritt {0}', ja: 'レベル進捗 {0}', ko: '레벨 진행률 {0}' }],
  ['等级 {0}', { tw: '等級 {0}', en: 'Level {0}', de: 'Stufe {0}', ja: 'レベル {0}', ko: '레벨 {0}' }],
  ['无法读取开源许可', { tw: '無法讀取開放原始碼授權', en: 'Couldn’t load open source licenses', de: 'Open-Source-Lizenzen konnten nicht geladen werden',
    ja: 'オープンソースライセンスを読み込めませんでした',
    ko: '오픈 소스 라이선스를 불러올 수 없습니다'
  }],
  ['Wi-Fi 已暂停，长按结束本次记录', {
    tw: 'Wi-Fi 已暫停，長按結束本次記錄',
    en: 'Paused on Wi-Fi. Press and hold to end this session.',
    de: 'Wegen WLAN pausiert. Gedrückt halten, um diese Sitzung zu beenden.',
    ja: 'Wi-Fi で一時停止中。長押しで記録を終了',
    ko: 'Wi-Fi로 일시 중지됨. 길게 눌러 기록 종료'
  }],
  ['长按停止记录', {
    tw: '長按停止記錄',
    en: 'Press and hold to stop recording',
    de: 'Gedrückt halten, um die Aufzeichnung zu beenden',
    ja: '長押しで記録を終了',
    ko: '길게 눌러 기록 종료'
  }],
  ['长按开始记录', {
    tw: '長按開始記錄',
    en: 'Press and hold to start recording',
    de: 'Gedrückt halten, um die Aufzeichnung zu starten',
    ja: '長押しで記録を開始',
    ko: '길게 눌러 기록 시작'
  }],

  // Route planner
  ['步行', { tw: '步行', en: 'Walk', de: 'Zu Fuß', ja: '徒歩', ko: '도보' }],
  ['无法显示路线，请重试。', {
    tw: '無法顯示路線，請重試。',
    en: 'Couldn’t show the route. Try again.',
    de: 'Route konnte nicht angezeigt werden. Versuche es erneut.',
    ja: 'ルートを表示できません。もう一度お試しください。',
    ko: '경로를 표시할 수 없습니다. 다시 시도하세요.'
  }],
  ['清空当前路线和所有选点？', {
    tw: '清空目前路線和所有選點？',
    en: 'Clear this route and all selected points?',
    de: 'Route und alle gewählten Punkte entfernen?',
    ja: 'ルートと選択した地点をすべて消去しますか？',
    ko: '경로와 선택한 지점을 모두 지울까요?'
  }],
  ['清空', { tw: '清空', en: 'Clear', de: 'Leeren', ja: '消去', ko: '지우기' }],
  ['全览路线', { tw: '全覽路線', en: 'Show entire route', de: 'Gesamte Route anzeigen', ja: 'ルート全体を表示', ko: '전체 경로 보기' }],
  ['无法显示路线全览，请手动缩放。', {
    tw: '無法顯示路線全覽，請手動縮放。',
    en: 'Couldn’t fit the route on the map. Zoom out manually.',
    de: 'Die Route passt nicht in den Kartenausschnitt. Zoome manuell heraus.',
    ja: 'ルート全体を表示できません。手動で縮小してください。',
    ko: '전체 경로를 표시할 수 없습니다. 직접 축소하세요.'
  }],
  ['已到达', { tw: '已到達', en: 'Arrived', de: 'Ziel erreicht', ja: '到着', ko: '도착' }],
  ['全程 {0}', { tw: '全程 {0}', en: 'Total {0}', de: 'Gesamt {0}', ja: '全長 {0}', ko: '전체 {0}' }],
  ['剩余 {0}', { tw: '剩餘 {0}', en: '{0} left', de: 'Noch {0}', ja: '残り {0}', ko: '남은 거리 {0}' }],
  ['约 {0}', { tw: '約 {0}', en: '~{0}', de: 'ca. {0}', ja: '約 {0}', ko: '약 {0}' }],
  ['沿线行进', { tw: '沿線行進', en: 'On route', de: 'Auf der Route', ja: 'ルート上', ko: '경로 이동 중' }],
  ['公交', { tw: '公車', en: 'Bus', de: 'Bus', ja: 'バス', ko: '버스' }],
  ['公交 · 不坐地铁', { tw: '公車 · 不搭捷運', en: 'Bus · No metro', de: 'Bus · Ohne U-Bahn', ja: 'バス · 地下鉄なし', ko: '버스 · 지하철 제외' }],
  ['步行 {0}', { tw: '步行 {0}', en: 'Walk {0}', de: '{0} zu Fuß', ja: '徒歩 {0}', ko: '도보 {0}' }],
  ['{0} 站', { tw: '{0} 站', en: '{0} stops', one: '{0} stop', de: '{0} Haltestellen', deOne: '{0} Haltestelle', ja: '{0} 停留所', ko: '{0}개 정류장' }],
  ['开往{0}', { tw: '開往{0}', en: 'Toward {0}', de: 'Richtung {0}', ja: '{0} 行き', ko: '{0} 방면' }],
  ['{0}上车', { tw: '在{0}上車', en: 'Board at {0}', de: 'Einstieg an der Haltestelle {0}', ja: '{0} で乗車', ko: '{0} 승차' }],
  ['{0}下车', { tw: '在{0}下車', en: 'Get off at {0}', de: 'Ausstieg an der Haltestelle {0}', ja: '{0} で下車', ko: '{0} 하차' }],
  ['偏离路线', { tw: '偏離路線', en: 'Off route', de: 'Abseits der Route', ja: 'ルート外', ko: '경로 이탈' }],
  ['查看乘车详情', { tw: '檢視乘車詳情', en: 'View bus details', de: 'Busdetails anzeigen', ja: '乗車情報を表示', ko: '승차 정보 보기' }],
  ['回到当前位置', { tw: '回到目前位置', en: 'Back to my location', de: 'Zurück zu meinem Standort', ja: '現在地に戻る', ko: '현재 위치로 돌아가기' }],
  ['结束导航', { tw: '結束導航', en: 'End navigation', de: 'Navigation beenden', ja: 'ナビを終了', ko: '안내 종료' }],
  ['重新规划', { tw: '重新規劃', en: 'Retry', de: 'Erneut versuchen', ja: '再検索', ko: '다시 탐색' }],
  ['{0}，查看乘车详情', { tw: '{0}，檢視乘車詳情', en: '{0}, view bus details', de: '{0}, Busdetails anzeigen', ja: '{0}、乗車情報を表示', ko: '{0}, 승차 정보 보기' }],
  ['正在规划…', { tw: '正在規劃…', en: 'Planning…', de: 'Route wird geplant…', ja: '検索中…', ko: '탐색 중…' }],
  ['点地图选择终点', { tw: '點地圖選擇終點', en: 'Tap destination', de: 'Ziel antippen', ja: '地図で目的地を選択', ko: '지도에서 목적지 선택' }],
  ['点地图选择起点', { tw: '點地圖選擇起點', en: 'Tap start', de: 'Start antippen', ja: '地図で出発地を選択', ko: '지도에서 출발지 선택' }],
  ['起点', { tw: '起點', en: 'Start', de: 'Start', ja: '出発地', ko: '출발지' }],
  ['终点', { tw: '終點', en: 'End', de: 'Ziel', ja: '目的地', ko: '목적지' }],
  ['途经点 {0}', { tw: '途經點 {0}', en: 'Stop {0}', de: 'Stopp {0}', ja: '経由地 {0}', ko: '경유지 {0}' }],
  ['{0} 个途经点', { tw: '{0} 個途經點', en: '{0} stops', one: '{0} stop', de: '{0} Stopps', deOne: '{0} Stopp', ja: '経由地 {0}か所', ko: '경유지 {0}개' }],
  ['插入途经点', { tw: '插入途經點', en: 'Add stop', de: 'Stopp einfügen', ja: '経由地を追加', ko: '경유지 추가' }],
  ['选择插入位置', { tw: '選擇插入位置', en: 'Where to add the stop', de: 'Stopp einfügen zwischen', ja: '経由地の追加位置を選択', ko: '경유지를 추가할 위치 선택' }],
  ['在{0}和{1}之间插入途经点', {
    tw: '在{0}和{1}之間插入途經點',
    en: 'Add a stop between {0} and {1}',
    de: 'Stopp zwischen {0} und {1} einfügen',
    ja: '{0}と{1}の間に経由地を追加',
    ko: '{0} 및 {1} 사이에 경유지 추가'
  }],
  ['点地图选择途经点', { tw: '點地圖選擇途經點', en: 'Tap the map to add a stop', de: 'Stopp auf der Karte antippen', ja: '地図で経由地を選択', ko: '지도에서 경유지 선택' }],
  ['不坐地铁', { tw: '不搭捷運', en: 'No metro', de: 'Ohne U-Bahn', ja: '地下鉄なし', ko: '지하철 제외' }],
  ['撤销上一个点', { tw: '復原上一個點', en: 'Undo last point', de: 'Letzten Punkt entfernen', ja: '最後の地点を取り消す', ko: '마지막 지점 취소' }],
  ['清空路线', { tw: '清空路線', en: 'Clear route', de: 'Route löschen', ja: 'ルートを消去', ko: '경로 지우기' }],
  ['退出规划', { tw: '離開規劃', en: 'Exit planner', de: 'Planung beenden', ja: 'ルート作成を終了', ko: '경로 계획 종료' }],
  ['骑行', { tw: '自行車', en: 'Bike', de: 'Rad', ja: '自転車', ko: '자전거' }],
  ['驾车', { tw: '開車', en: 'Drive', de: 'Auto', ja: '車', ko: '자동차' }],
  ['导入探索', { tw: '匯入探索', en: 'Import', de: 'Importieren', ja: '読み込む', ko: '가져오기' }],
  ['沿线导航', { tw: '沿線導航', en: 'Navigate', de: 'Navigieren', ja: 'ナビ開始', ko: '길 안내' }],
  ['{0} 点', { tw: '{0} 點', en: '{0}\u00a0pts', de: '{0}\u00a0Punkte', deOne: '{0}\u00a0Punkt', ja: '{0} 地点', ko: '지점 {0}개' }],

  // Satellite charts
  ['参与定位', { tw: '參與定位', en: 'Used', de: 'Genutzt', ja: '使用中', ko: '사용 중' }],
  ['未参与', { tw: '未參與', en: 'Unused', de: 'Ungenutzt', ja: '未使用', ko: '미사용' }],
  ['状态未知', { tw: '狀態未知', en: 'Unknown', de: 'Unbekannt', ja: '状態不明', ko: '상태 미상' }],
  ['{0} 卫星 {1}', { tw: '{0} 衛星 {1}', en: '{0} satellite {1}', de: '{0}-Satellit {1}', ja: '{0} 衛星 {1}', ko: '{0} 위성 {1}' }],
  ['，参与状态未知', { tw: '，參與狀態未知', en: ', usage unknown', de: ', Nutzung unbekannt', ja: '、使用状況不明', ko: ', 사용 여부 미상' }],
  ['，参与定位', { tw: '，參與定位', en: ', used', de: ', genutzt', ja: '、測位に使用中', ko: ', 위치 확인에 사용 중' }],
  ['，未参与', { tw: '，未參與', en: ', unused', de: ', ungenutzt', ja: '、未使用', ko: ', 미사용' }],
  ['，方位角 {0}°，仰角 {1}°', {
    tw: '，方位角 {0}°，仰角 {1}°',
    en: ', azimuth {0}°, elevation {1}°',
    de: ', Azimut {0}°, Höhe {1}°',
    ja: '、方位角 {0}°、仰角 {1}°',
    ko: ', 방위각 {0}°, 고도각 {1}°'
  }],
  ['卫星明细', { tw: '衛星明細', en: 'Details', de: 'Details', ja: '衛星の詳細', ko: '위성 세부 정보' }],
  ['{0} 颗可见', { tw: '{0} 顆可見', en: '{0} visible', de: '{0} sichtbar', ja: '可視 {0} 基', ko: '보이는 위성 {0}개' }],
  ['{0} 颗参与 · {1} 颗可见', {
    tw: '{0} 顆參與 · {1} 顆可見',
    en: '{0} used · {1} visible',
    de: '{0} genutzt · {1} sichtbar',
    ja: '使用中 {0} 基 · 可視 {1} 基',
    ko: '사용 중 {0}개 · 보임 {1}개'
  }],
  ['卫星分布，横向为方位角，纵向为仰角', {
    tw: '衛星分佈，橫向為方位角，縱向為仰角',
    en: 'Satellite chart. Azimuth runs horizontally and elevation runs vertically.',
    de: 'Satellitendiagramm. Die horizontale Achse zeigt den Azimut, die vertikale die Höhe.',
    ja: '衛星分布。横軸は方位角、縦軸は仰角です',
    ko: '위성 분포. 가로축은 방위각, 세로축은 고도각입니다'
  }],
  ['卫星编号', { tw: '衛星編號', en: 'Satellite ID', de: 'Satelliten-ID', ja: '衛星番号', ko: '위성 번호' }],
  ['方位角', { tw: '方位角', en: 'Azimuth', de: 'Azimut', ja: '方位角', ko: '방위각' }],
  ['仰角', { tw: '仰角', en: 'Elevation', de: 'Höhe', ja: '仰角', ko: '고도각' }],
  ['载噪比 dB-Hz', { tw: '載噪比 dB-Hz', en: 'C/N₀ dB-Hz', de: 'C/N₀ dB-Hz', ja: 'C/N₀ dB-Hz', ko: 'C/N₀ dB-Hz' }],
  ['{0} 颗', { tw: '{0} 顆', en: '{0}', de: '{0}', ja: '{0} 基', ko: '{0}개' }],
  ['卫星天空图', { tw: '衛星天空圖', en: 'Sky plot', de: 'Himmelsansicht', ja: '衛星の配置図', ko: '위성 배치도' }],
  ['，载噪比 {0} dB-Hz', { tw: '，載噪比 {0} dB-Hz', en: ', C/N₀ {0} dB-Hz', de: ', C/N₀ {0} dB-Hz', ja: '、C/N₀ {0} dB-Hz', ko: ', C/N₀ {0} dB-Hz' }],
  ['，参与定位 {0} 颗', { tw: '，參與定位 {0} 顆', en: ', {0} used', de: ', {0} genutzt', ja: '、使用中 {0} 基', ko: ', 사용 중 {0}개' }],

  // Settings
  ['通用', { tw: '一般', en: 'General', de: 'Allgemein', ja: '一般', ko: '일반' }],
  ['定位与记录', { tw: '定位與記錄', en: 'Location & recording', de: 'Ortung und Aufzeichnung', ja: '位置情報と記録', ko: '위치 및 기록' }],
  ['数据管理', { tw: '資料管理', en: 'Data management', de: 'Datenverwaltung', ja: 'データ管理', ko: '데이터 관리' }],
  ['应用信息', { tw: 'App 資訊', en: 'App information', de: 'App-Informationen', ja: 'アプリ情報', ko: '앱 안내' }],
  ['底栏指标', { tw: '底欄指標', en: 'Bottom bar metric', de: 'Untere Leiste', ja: '下部バーの表示', ko: '하단 표시 항목' }],
  ['记录模式', { tw: '記錄模式', en: 'Recording mode', de: 'Aufnahmemodus', ja: '記録モード', ko: '기록 모드' }],
  ['定位与跟随', { tw: '定位與跟隨', en: 'Location & follow mode', de: 'Standort und Folgemodus', ja: '現在地と追従', ko: '위치 및 따라가기' }],
  ['外观，{0}', { tw: '外觀，{0}', en: 'Appearance, {0}', de: 'Darstellung, {0}', ja: '外観、{0}', ko: '화면 모드, {0}' }],
  ['{0}，{1}', { tw: '{0}，{1}', en: '{0}, {1}', de: '{0}, {1}', ja: '{0}、{1}', ko: '{0}, {1}' }],
  ['语言', { tw: '語言', en: 'Language', de: 'Sprache', ja: '言語', ko: '언어' }],
  ['外观', { tw: '外觀', en: 'Appearance', de: 'Darstellung', ja: '外観', ko: '화면 모드' }],
  ['计量单位', { tw: '計量單位', en: 'Units', de: 'Maßeinheiten', ja: '単位', ko: '측정 단위' }],
  ['公制', { tw: '公制', en: 'Metric', de: 'Metrisch', ja: 'メートル法', ko: '미터법' }],
  ['英制', { tw: '英制', en: 'Imperial', de: 'Imperial', ja: 'ヤード・ポンド法', ko: '야드파운드법' }],
  ['无法保存计量单位设置。', {
    tw: '無法儲存計量單位設定。',
    en: 'Couldn’t save the unit preference.',
    de: 'Maßeinheiten konnten nicht gespeichert werden.',
    ja: '単位設定を保存できません。',
    ko: '단위 설정을 저장할 수 없습니다.'
  }],
  ['等级进度环', { tw: '等級進度環', en: 'Level progress ring', de: 'Fortschrittsring', ja: 'レベル進捗リング', ko: '레벨 진행 링' }],
  ['{0} 个网络', { tw: '{0} 個網路', en: '{0} networks', one: '{0} network', de: '{0} Netzwerke', deOne: '{0} Netzwerk', ja: '{0} ネットワーク', ko: '네트워크 {0}개' }],
  ['关闭', { tw: '關閉', en: 'Close', de: 'Schließen', ja: '閉じる', ko: '닫기' }],
  ['仅用卫星定位消雾', { tw: '僅用衛星定位消霧', en: 'Satellite only', de: 'Nur Satelliten', ja: '衛星測位でのみ霧を晴らす', ko: '위성 위치로만 안개 걷기' }],
  ['结束记录后可更改', {
    tw: '結束記錄後可更改',
    en: 'Stop recording to change this setting',
    de: 'Beende die Aufzeichnung, um diese Einstellung zu ändern',
    ja: '記録終了後に変更できます',
    ko: '기록 종료 후 변경 가능'
  }],
  ['仅接受卫星或 RTK 定位', {
    tw: '僅接受衛星或 RTK 定位',
    en: 'Clear fog with GNSS or RTK fixes',
    de: 'Nebel nur bei GNSS- oder RTK-Ortung lichten',
    ja: '衛星または RTK 測位のみ使用',
    ko: '위성 또는 RTK 위치만 사용'
  }],
  ['记录键', { tw: '記錄鍵', en: 'Record button', de: 'Aufnahmetaste', ja: '記録ボタン', ko: '기록 버튼' }],
  ['长按开始或停止记录时振动一次', { tw: '長按開始或停止記錄時振動一次', en: 'One tap when you hold the button to start or stop recording', de: 'Eine Vibration beim Starten oder Stoppen durch Gedrückthalten', ja: '長押しで記録を開始・停止するときに1回振動', ko: '길게 눌러 기록을 시작하거나 종료할 때 한 번 진동' }],
  ['记录时保持屏幕常亮', {
    tw: '記錄時保持螢幕恆亮',
    en: 'Keep screen on during recording',
    de: 'Bildschirm bei Aufzeichnung anlassen',
    ja: '記録中は画面を常時点灯',
    ko: '기록 중 화면 켜짐 유지'
  }],
  ['已停用', { tw: '已停用', en: 'Off', de: 'Aus', ja: 'オフ', ko: '사용 안 함' }],

  // Snapshots and backups
  ['本机快照', { tw: '本機快照', en: 'Local snapshots', de: 'Lokale Schnappschüsse', ja: '端末内のスナップショット', ko: '기기 스냅샷' }],
  ['连接 WebDAV', { tw: '連線至 WebDAV', en: 'Connect WebDAV', de: 'WebDAV verbinden', ja: 'WebDAV に接続', ko: 'WebDAV 연결' }],
  ['备份历史', { tw: '備份記錄', en: 'History', de: 'Verlauf', ja: 'バックアップ履歴', ko: '백업 기록' }],
  ['恢复预览', { tw: '還原預覽', en: 'Restore preview', de: 'Wiederherstellung prüfen', ja: '復元プレビュー', ko: '복원 미리 보기' }],
  ['导出 VRSS', { tw: '匯出 VRSS', en: 'Export VRSS', de: 'VRSS exportieren', ja: 'VRSS を書き出す', ko: 'VRSS 내보내기' }],
  ['暂无', { tw: '尚無', en: 'None', de: 'Keine', ja: 'なし', ko: '없음' }],
  ['正在读取连接', { tw: '正在讀取連線', en: 'Loading connection', de: 'Verbindung wird geladen', ja: '接続情報を読み込み中', ko: '연결 정보 불러오는 중' }],
  ['备份失败，请稍后重试。', {
    tw: '備份失敗，請稍後重試。',
    en: 'Backup failed. Try again later.',
    de: 'Sicherung fehlgeschlagen. Versuche es später erneut.',
    ja: 'バックアップに失敗しました。しばらくしてからお試しください。',
    ko: '백업에 실패했습니다. 잠시 후 다시 시도하세요.'
  }],
  ['无法读取凭据', { tw: '無法讀取登入資訊', en: 'Can’t read credentials', de: 'Zugangsdaten nicht lesbar', ja: '認証情報を読み込めません', ko: '인증 정보를 읽을 수 없습니다' }],
  ['操作未完成，请检查文件、存储空间或网络后重试。', {
    tw: '操作未完成，請檢查檔案、儲存空間或網路後重試。',
    en: 'Couldn’t complete the action. Check the file, free space or your connection and try again.',
    de: 'Vorgang fehlgeschlagen. Prüfe die Datei, den freien Speicher oder die Verbindung und versuche es erneut.',
    ja: '操作を完了できません。ファイル、空き容量、接続を確認して再試行してください。',
    ko: '작업을 완료할 수 없습니다. 파일, 저장 공간 또는 연결을 확인한 후 다시 시도하세요.'
  }],
  ['无法刷新本机存档状态。', {
    tw: '無法重新整理本機存檔狀態。',
    en: 'Couldn’t refresh local archives.',
    de: 'Lokale Archive konnten nicht aktualisiert werden.',
    ja: '端末内のアーカイブ情報を更新できません。',
    ko: '기기의 보관 파일 정보를 새로고칠 수 없습니다.'
  }],
  ['正在下载快照', { tw: '正在下載快照', en: 'Downloading snapshot', de: 'Schnappschuss wird heruntergeladen', ja: 'スナップショットをダウンロード中', ko: '스냅샷 다운로드 중' }],
  ['正在校验存档', { tw: '正在驗證存檔', en: 'Verifying archive', de: 'Archiv wird geprüft', ja: 'アーカイブを検証中', ko: '보관 파일 확인 중' }],
  ['请先结束记录，再恢复存档。', {
    tw: '請先結束記錄，再還原存檔。',
    en: 'Stop recording before restoring an archive.',
    de: 'Beende die Aufzeichnung, bevor du ein Archiv wiederherstellst.',
    ja: '記録を終了してからアーカイブを復元してください。',
    ko: '기록을 종료한 후 보관 파일을 복원하세요.'
  }],
  ['正在校验并比对地图', { tw: '正在驗證並比對地圖', en: 'Verifying and comparing maps', de: 'Karten werden geprüft und verglichen', ja: '地図を検証・比較中', ko: '지도 확인 및 비교 중' }],
  ['存档与本机的探索区域完全一致。', {
    tw: '存檔與本機的探索區域完全一致。',
    en: 'The archive and local map cover exactly the same areas.',
    de: 'Das Archiv und die lokale Karte decken genau dieselben Flächen ab.',
    ja: 'アーカイブと端末の探索済みエリアは同じです。',
    ko: '보관 파일과 기기의 탐색 영역이 정확히 일치합니다.'
  }],
  ['当前存档没有可合并的新增区域。', {
    tw: '目前存檔沒有可合併的新增區域。',
    en: 'This archive has no new areas to merge.',
    de: 'Dieses Archiv enthält keine neuen Flächen zum Zusammenführen.',
    ja: 'このアーカイブに統合できる新しいエリアはありません。',
    ko: '이 보관 파일에는 병합할 새 영역이 없습니다.'
  }],
  ['正在读取轨迹', { tw: '正在讀取軌跡', en: 'Reading track', de: 'Spur wird gelesen', ja: '軌跡を読み込み中', ko: '이동 경로 불러오는 중' }],
  ['请先结束记录，再导入轨迹。', {
    tw: '請先結束記錄，再匯入軌跡。',
    en: 'Stop recording before importing a track.',
    de: 'Beende die Aufzeichnung, bevor du eine Spur importierst.',
    ja: '記録を終了してから軌跡を読み込んでください。',
    ko: '기록을 종료한 후 이동 경로를 가져오세요.'
  }],
  ['这条轨迹已全部探索。', {
    tw: '這條軌跡已全部探索。',
    en: 'You’ve already explored this entire track.',
    de: 'Du hast diese Spur bereits vollständig erkundet.',
    ja: 'この軌跡はすべて探索済みです。',
    ko: '이 이동 경로는 이미 모두 탐색했습니다.'
  }],
  ['正在保存探索数据', { tw: '正在儲存探索資料', en: 'Saving exploration data', de: 'Erkundungsdaten werden gespeichert', ja: '探索データを保存中', ko: '탐색 데이터 저장 중' }],
  ['已替换本机数据', { tw: '已取代本機資料', en: 'Local data replaced', de: 'Lokale Daten ersetzt', ja: '端末のデータを置き換えました', ko: '기기 데이터 교체 완료' }],
  ['已合并新增区域', { tw: '已合併新增區域', en: 'New areas merged', de: 'Neue Flächen zusammengeführt', ja: '新しいエリアを統合しました', ko: '새 영역 병합 완료' }],
  ['{0}，已升至 {1} 级', {
    tw: '{0}，已升至 {1} 級',
    en: '{0}. Reached level {1}.',
    de: '{0}. Stufe {1} erreicht.',
    ja: '{0}。レベル {1} に上がりました',
    ko: '{0}. 레벨 {1} 달성'
  }],
  ['本机独有的 {0} 将从地图消失。', {
    tw: '本機獨有的 {0} 將從地圖消失。',
    en: 'You’ll lose {0} found only on this device.',
    de: 'Du verlierst {0}, die nur auf diesem Gerät gespeichert sind.',
    ja: 'この端末にしかない {0} が地図から消えます。',
    ko: '이 기기에만 있는 {0} 영역이 지도에서 사라집니다.'
  }],
  ['替换「{0}」的探索数据？', {
    tw: '取代「{0}」的探索資料？',
    en: 'Replace exploration data in “{0}”?',
    de: 'Erkundungsdaten in „{0}“ ersetzen?',
    ja: '「{0}」の探索データを置き換えますか？',
    ko: '‘{0}’의 탐색 데이터를 교체할까요?'
  }],
  ['替换前会为已有数据创建本机快照。', {
    tw: '取代前會先為現有資料建立本機快照。',
    en: 'A local snapshot of your existing data will be saved first.',
    de: 'Zuerst wird ein lokaler Schnappschuss deiner bisherigen Daten gespeichert.',
    ja: '置き換える前に現在のデータを端末にスナップショットとして保存します。',
    ko: '교체하기 전에 기기에 기존 데이터의 스냅샷을 만듭니다.'
  }],
  ['确认替换', { tw: '確認取代', en: 'Replace', de: 'Ersetzen', ja: '置き換え', ko: '교체' }],
  ['正在导出 {0}', { tw: '正在匯出 {0}', en: 'Exporting {0}', de: '{0} wird exportiert', ja: '{0} を書き出し中', ko: '{0} 내보내는 중' }],
  ['已导出 {0}', { tw: '已匯出 {0}', en: 'Exported {0}', de: '{0} exportiert', ja: '{0} を書き出しました', ko: '{0} 내보내기 완료' }],
  ['正在测试读写权限', {
    tw: '正在測試讀寫權限',
    en: 'Testing read and write access',
    de: 'Lese- und Schreibzugriff wird geprüft',
    ja: '読み書きの権限を確認中',
    ko: '읽기 및 쓰기 권한 확인 중'
  }],
  ['快照将保存到 {0}，同名文件会被覆盖。', {
    tw: '快照將儲存到 {0}，同名檔案會被覆蓋。',
    en: 'Snapshots will be saved to {0}. Files with the same name will be overwritten.',
    de: 'Schnappschüsse werden in {0} gespeichert. Gleichnamige Dateien werden überschrieben.',
    ja: 'スナップショットは {0} に保存され、同名のファイルは上書きされます。',
    ko: '스냅샷을 {0}에 저장합니다. 이름이 같은 파일은 덮어씁니다.'
  }],
  ['仍在使用原备份位置？', { tw: '仍在使用原備份位置？', en: 'Same backup location?', de: 'Gleicher Sicherungsort?', ja: '以前と同じバックアップ先ですか？', ko: '이전과 같은 백업 위치인가요?' }],
  ['无法核对旧凭据。', {
    tw: '無法核對舊登入資訊。',
    en: 'Couldn’t verify the old credentials.',
    de: 'Bisherige Zugangsdaten konnten nicht geprüft werden.',
    ja: '以前の認証情報を確認できません。',
    ko: '이전 인증 정보를 확인할 수 없습니다.'
  }],
  ['仅当服务器、账号和目录都与原来相同时，才保留各库的进度和自动备份。更换位置会重置进度并关闭自动备份。', {
    tw: '僅當伺服器、帳號和目錄都與原來相同時，才保留各資料庫的進度和自動備份。更換位置會重設進度並關閉自動備份。',
    en: 'Keep backup progress and schedules only if the server, account and folder are all unchanged. Changing the location resets progress and turns off automatic backups.',
    de: 'Behalte den Sicherungsstand und die Zeitpläne nur bei, wenn Server, Konto und Ordner unverändert sind. Ein Ortswechsel setzt den Stand zurück und deaktiviert automatische Sicherungen.',
    ja: 'サーバー、アカウント、フォルダがすべて同じ場合のみ、各データベースの進捗と自動バックアップ設定を保持してください。保存先の変更で進捗はリセットされ、自動バックアップはオフになります。',
    ko: '서버, 계정, 폴더가 모두 같은 경우에만 각 데이터베이스의 백업 상태와 자동 백업 설정을 유지하세요. 위치를 바꾸면 백업 상태가 초기화되고 자동 백업이 꺼집니다.'
  }],
  ['原位置，保留设置', { tw: '原位置，保留設定', en: 'Same, keep settings', de: 'Gleich, Einstellungen behalten', ja: '同じ場所・設定を保持', ko: '같은 위치, 설정 유지' }],
  ['新位置，重置设置', { tw: '新位置，重設設定', en: 'New, reset settings', de: 'Neu, Einstellungen zurücksetzen', ja: '新しい場所・設定をリセット', ko: '새 위치, 설정 초기화' }],
  ['更换位置会重置各库的备份进度并关闭自动备份，远端快照保留。', {
    tw: '更換位置會重設各資料庫的備份進度並關閉自動備份，遠端快照保留。',
    en: 'Changing the location resets backup progress and turns off automatic backups for all databases. Remote snapshots will be kept.',
    de: 'Ein Wechsel setzt den Sicherungsstand zurück und deaktiviert automatische Sicherungen für alle Datenbanken. Schnappschüsse auf dem Server bleiben erhalten.',
    ja: '保存先を変更すると、全データベースのバックアップ進捗がリセットされ、自動バックアップがオフになります。サーバー上のスナップショットは残ります。',
    ko: '위치를 바꾸면 모든 데이터베이스의 백업 상태가 초기화되고 자동 백업이 꺼집니다. 서버의 스냅샷은 유지됩니다.'
  }],
  ['各库的备份进度和自动备份设置将保留。', {
    tw: '各資料庫的備份進度和自動備份設定將保留。',
    en: 'All databases will keep their backup progress and schedules.',
    de: 'Sicherungsstand und Zeitpläne bleiben für alle Datenbanken erhalten.',
    ja: '各データベースのバックアップ進捗と自動バックアップ設定を保持します。',
    ko: '각 데이터베이스의 백업 상태와 자동 백업 설정이 유지됩니다.'
  }],
  ['更换 WebDAV 位置？', {
    tw: '更換 WebDAV 位置？',
    en: 'Change WebDAV location?',
    de: 'WebDAV-Speicherort ändern?',
    ja: 'WebDAV の保存先を変更しますか？',
    ko: 'WebDAV 위치를 변경할까요?'
  }],
  ['保存 WebDAV 连接？', {
    tw: '儲存 WebDAV 連線？',
    en: 'Save WebDAV connection?',
    de: 'WebDAV-Verbindung speichern?',
    ja: 'WebDAV 接続を保存しますか？',
    ko: 'WebDAV 연결을 저장할까요?'
  }],
  ['保存连接', { tw: '儲存連線', en: 'Save', de: 'Speichern', ja: '接続を保存', ko: '연결 저장' }],
  ['创建快照目录？', {
    tw: '建立快照目錄？',
    en: 'Create snapshot folder?',
    de: 'Ordner für Schnappschüsse erstellen?',
    ja: 'スナップショット用フォルダを作成しますか？',
    ko: '스냅샷 폴더를 만들까요?'
  }],
  ['{0} 尚不存在，是否创建并测试读写权限？', {
    tw: '{0} 尚不存在，是否建立並測試讀寫權限？',
    en: '{0} doesn’t exist. Create it and test read and write access?',
    de: '{0} existiert nicht. Ordner erstellen und Lese- und Schreibzugriff prüfen?',
    ja: '{0} がありません。作成して読み書きの権限を確認しますか？',
    ko: '{0} 경로가 없습니다. 폴더를 만들고 읽기 및 쓰기 권한을 확인할까요?'
  }],
  ['创建并测试', { tw: '建立並測試', en: 'Create & test', de: 'Erstellen und prüfen', ja: '作成して確認', ko: '만들고 확인' }],
  ['正在保存连接', { tw: '正在儲存連線', en: 'Saving connection', de: 'Verbindung wird gespeichert', ja: '接続を保存中', ko: '연결 저장 중' }],
  ['已连接 WebDAV', { tw: '已連線至 WebDAV', en: 'Connected to WebDAV', de: 'Mit WebDAV verbunden', ja: 'WebDAV に接続しました', ko: 'WebDAV에 연결했습니다' }],
  ['已连接 WebDAV，定时任务未能恢复，请重新开启自动备份。', {
    tw: '已連線至 WebDAV，但無法恢復排程，請重新啟用自動備份。',
    en: 'Connected to WebDAV. Scheduling couldn’t resume. Turn on automatic backups again.',
    de: 'Mit WebDAV verbunden. Der Zeitplan konnte nicht fortgesetzt werden. Aktiviere automatische Sicherungen erneut.',
    ja: 'WebDAV に接続しましたが、定期実行を再開できません。自動バックアップを再度オンにしてください。',
    ko: 'WebDAV에 연결했지만 예약 작업을 재개하지 못했습니다. 자동 백업을 다시 켜세요.'
  }],
  ['断开 WebDAV？', { tw: '中斷 WebDAV 連線？', en: 'Disconnect WebDAV?', de: 'WebDAV trennen?', ja: 'WebDAV 接続を解除しますか？', ko: 'WebDAV 연결을 끊을까요?' }],
  ['将移除共用凭据并关闭所有数据库的自动备份。服务器上的快照会保留。', {
    tw: '將移除共用登入資訊並關閉所有資料庫的自動備份。伺服器上的快照會保留。',
    en: 'Shared credentials will be removed and automatic backups turned off for all databases. Snapshots on the server will be kept.',
    de: 'Gemeinsame Zugangsdaten werden entfernt und automatische Sicherungen für alle Datenbanken deaktiviert. Schnappschüsse auf dem Server bleiben erhalten.',
    ja: '共通の認証情報が削除され、すべてのデータベースで自動バックアップがオフになります。サーバー上のスナップショットは残ります。',
    ko: '공유 인증 정보를 삭제하고 모든 데이터베이스의 자동 백업을 끕니다. 서버의 스냅샷은 유지됩니다.'
  }],
  ['断开连接', { tw: '中斷連線', en: 'Disconnect', de: 'Trennen', ja: '接続を解除', ko: '연결 끊기' }],
  ['正在断开', { tw: '正在中斷連線', en: 'Disconnecting', de: 'Verbindung wird getrennt', ja: '接続を解除中', ko: '연결 끊는 중' }],
  ['备份快照', { tw: '備份快照', en: 'Backup snapshot', de: 'Schnappschuss', ja: 'バックアップスナップショット', ko: '백업 스냅샷' }],
  ['与上一份快照对比', {
    tw: '與上一份快照比較',
    en: 'Compare with previous snapshot',
    de: 'Mit vorigem Schnappschuss vergleichen',
    ja: '前のスナップショットと比較',
    ko: '이전 스냅샷과 비교'
  }],
  ['查看恢复预览', { tw: '檢視還原預覽', en: 'Preview restore', de: 'Wiederherstellung prüfen', ja: '復元内容を確認', ko: '복원 미리 보기' }],
  ['正在上传并回读校验', { tw: '正在上傳並回讀驗證', en: 'Uploading and verifying', de: 'Hochladen und prüfen', ja: 'アップロードして再読み込み・検証中', ko: '업로드 후 다시 읽어 확인하는 중' }],
  ['已备份并校验 FWSS', {
    tw: '已備份並驗證 FWSS',
    en: 'FWSS backed up and verified',
    de: 'FWSS gesichert und geprüft',
    ja: 'FWSS のバックアップと検証が完了しました',
    ko: 'FWSS 백업 및 확인 완료'
  }],
  ['检查凭据中', { tw: '檢查登入資訊中', en: 'Checking…', de: 'Prüfung läuft…', ja: '認証情報を確認中', ko: '인증 정보 확인 중' }],
  ['重新连接', { tw: '重新連線', en: 'Reconnect', de: 'Neu verbinden', ja: '再接続', ko: '다시 연결' }],
  ['重试读取', { tw: '重新讀取', en: 'Read again', de: 'Erneut lesen', ja: '再読み込み', ko: '다시 읽기' }],
  ['重试备份', { tw: '重試備份', en: 'Retry backup', de: 'Sicherung wiederholen', ja: 'バックアップを再試行', ko: '백업 다시 시도' }],
  ['备份新进度', { tw: '備份新進度', en: 'Back up changes', de: 'Änderungen sichern', ja: '変更をバックアップ', ko: '변경 사항 백업' }],
  ['立即备份', { tw: '立即備份', en: 'Back up now', de: 'Jetzt sichern', ja: '今すぐバックアップ', ko: '지금 백업' }],
  ['凭据缺失', { tw: '缺少登入資訊', en: 'Missing credentials', de: 'Zugangsdaten fehlen', ja: '認証情報なし', ko: '인증 정보 없음' }],
  ['每日自动', { tw: '每日自動', en: 'Daily', de: 'Täglich', ja: '毎日', ko: '매일 자동' }],
  ['手动', { tw: '手動', en: 'Manual', de: 'Manuell', ja: '手動', ko: '수동' }],
  ['当前数据库，{0}，{1}', {
    tw: '目前資料庫，{0}，{1}',
    en: 'Current database, {0}, {1}',
    de: 'Aktuelle Datenbank, {0}, {1}',
    ja: '現在のデータベース、{0}、{1}',
    ko: '현재 데이터베이스, {0}, {1}'
  }],
  ['上次备份  {0}', { tw: '上次備份  {0}', en: 'Last backup  {0}', de: 'Letzte Sicherung  {0}', ja: '前回のバックアップ  {0}', ko: '마지막 백업  {0}' }],
  ['此库尚未备份', { tw: '此資料庫尚未備份', en: 'No backup yet', de: 'Noch keine Sicherung', ja: 'まだバックアップがありません', ko: '아직 백업이 없습니다' }],
  ['按数据库分别备份', {
    tw: '按資料庫分別備份',
    en: 'Separate backups for each database',
    de: 'Separate Sicherungen pro Datenbank',
    ja: 'データベースごとにバックアップ',
    ko: '데이터베이스별로 백업'
  }],
  ['连接', { tw: '連線', en: 'Connect', de: 'Verbinden', ja: '接続', ko: '연결' }],
  ['最近快照  {0}', { tw: '最近快照  {0}', en: 'Latest  {0}', de: 'Zuletzt  {0}', ja: '最新  {0}', ko: '최근 스냅샷  {0}' }],
  ['暂无快照', { tw: '尚無快照', en: 'No snapshots', de: 'Keine Schnappschüsse', ja: 'スナップショットなし', ko: '스냅샷 없음' }],
  ['{0} 份', { tw: '{0} 份', en: '{0}', de: '{0}', ja: '{0} 件', ko: '{0}개' }],
  ['本机保存', { tw: '本機儲存', en: 'Saved locally', de: 'Lokal gespeichert', ja: '端末に保存', ko: '기기에 저장' }],
  ['导入', { tw: '匯入', en: 'Import', de: 'Importieren', ja: '読み込み', ko: '가져오기' }],
  ['导入 FWSS 或 VRSS 存档', {
    tw: '匯入 FWSS 或 VRSS 存檔',
    en: 'Import FWSS or VRSS archive',
    de: 'FWSS- oder VRSS-Archiv importieren',
    ja: 'FWSS または VRSS を読み込む',
    ko: 'FWSS 또는 VRSS 보관 파일 가져오기'
  }],
  ['GPX 轨迹', { tw: 'GPX 軌跡', en: 'GPX track', de: 'GPX-Spur', ja: 'GPX 軌跡', ko: 'GPX 경로' }],
  ['导入 GPX 轨迹', { tw: '匯入 GPX 軌跡', en: 'Import GPX track', de: 'GPX-Spur importieren', ja: 'GPX 軌跡を読み込む', ko: 'GPX 경로 가져오기' }],
  ['导出', { tw: '匯出', en: 'Export', de: 'Exportieren', ja: '書き出し', ko: '내보내기' }],
  ['导出 FWSS', { tw: '匯出 FWSS', en: 'Export FWSS', de: 'FWSS exportieren', ja: 'FWSS を書き出す', ko: 'FWSS 내보내기' }],
  ['删除本机快照', { tw: '刪除本機快照', en: 'Delete local snapshot', de: 'Lokalen Schnappschuss löschen', ja: '端末内のスナップショットを削除', ko: '기기 스냅샷 삭제' }],
  ['删除本机快照？', { tw: '刪除本機快照？', en: 'Delete local snapshot?', de: 'Lokalen Schnappschuss löschen?', ja: '端末内のスナップショットを削除しますか？', ko: '기기 스냅샷을 삭제할까요?' }],
  ['{0} 将被删除，当前探索数据不受影响。', {
    tw: '{0} 將被刪除，目前探索資料不受影響。',
    en: '{0} will be deleted. Your current exploration data will be kept.',
    de: '{0} wird gelöscht. Deine aktuellen Erkundungsdaten bleiben erhalten.',
    ja: '{0} を削除します。現在の探索データは残ります。',
    ko: '{0} 삭제 후에도 현재 탐색 데이터는 유지됩니다.'
  }],
  ['{0} 的快照', { tw: '{0} 的快照', en: 'Snapshot from {0}', de: 'Schnappschuss vom {0}', ja: '{0} のスナップショット', ko: '{0} 스냅샷' }],
  ['正在删除', { tw: '正在刪除', en: 'Deleting', de: 'Wird gelöscht', ja: '削除中', ko: '삭제 중' }],
  ['创建快照', { tw: '建立快照', en: 'New snapshot', de: 'Neuer Schnappschuss', ja: 'スナップショットを作成', ko: '스냅샷 만들기' }],
  ['正在生成快照', { tw: '正在產生快照', en: 'Creating snapshot', de: 'Schnappschuss wird erstellt', ja: 'スナップショットを作成中', ko: '스냅샷 만드는 중' }],
  ['本机快照已保存', { tw: '本機快照已儲存', en: 'Local snapshot saved', de: 'Lokaler Schnappschuss gespeichert', ja: '端末にスナップショットを保存しました', ko: '기기에 스냅샷을 저장했습니다' }],
  ['点选快照查看恢复预览。卸载应用会移除本机快照，需要长期保留时请导出。', {
    tw: '點選快照預覽還原結果。移除應用程式時會一併刪除本機快照，請先匯出需要保留的快照。',
    en: 'Tap a snapshot to preview a restore. Export snapshots you want to keep before uninstalling the app, which removes all local snapshots.',
    de: 'Tippe für eine Vorschau auf einen Schnappschuss. Exportiere wichtige Schnappschüsse vor der Deinstallation, da dabei alle lokalen Schnappschüsse gelöscht werden.',
    ja: 'スナップショットをタップして復元内容を確認できます。アプリを削除すると端末内のスナップショットも消えるため、残したいものは書き出してください。',
    ko: '스냅샷을 누르면 복원 내용을 미리 볼 수 있습니다. 앱을 삭제하면 기기 스냅샷도 삭제되므로 보관할 스냅샷은 미리 내보내세요.'
  }],
  ['服务器地址', { tw: '伺服器網址', en: 'Server', de: 'Server', ja: 'サーバーアドレス', ko: '서버 주소' }],
  ['账号', { tw: '帳號', en: 'Account', de: 'Konto', ja: 'アカウント', ko: '계정' }],
  ['用户名', { tw: '使用者名稱', en: 'Username', de: 'Benutzername', ja: 'ユーザー名', ko: '사용자 이름' }],
  ['密码', { tw: '密碼', en: 'Password', de: 'Passwort', ja: 'パスワード', ko: '비밀번호' }],
  ['密码或应用密码', { tw: '密碼或應用程式密碼', en: 'App password', de: 'App-Passwort', ja: 'パスワードまたはアプリ用パスワード', ko: '비밀번호 또는 앱 비밀번호' }],
  ['根目录', { tw: '根目錄', en: 'Root folder', de: 'Stammordner', ja: 'ルートフォルダ', ko: '루트 폴더' }],
  ['留空使用服务器根目录', { tw: '留空使用伺服器根目錄', en: 'Blank for server root', de: 'Leer lassen für Serverstamm', ja: '空欄でサーバーのルートを使用', ko: '비워 두면 서버 루트 사용' }],
  ['各数据库共用此连接。当前库的快照保存在根目录下的 {0}。测试时会写入并删除一个临时文件。', {
    tw: '各資料庫共用此連線。目前資料庫的快照儲存在根目錄下的 {0}。測試時會寫入並刪除一個暫存檔。',
    en: 'All databases share this connection. Snapshots for this database go in {0} under the root folder. The test writes and deletes a temporary file.',
    de: 'Alle Datenbanken nutzen diese Verbindung. Schnappschüsse dieser Datenbank liegen unter {0} im Stammordner. Der Test erstellt und löscht eine temporäre Datei.',
    ja: 'この接続は全データベースで共用します。現在のスナップショットはルートフォルダ内の {0} に保存されます。テストでは一時ファイルを作成して削除します。',
    ko: '모든 데이터베이스가 이 연결을 공유합니다. 현재 데이터베이스의 스냅샷은 루트 폴더 아래 {0}에 저장됩니다. 테스트 중 임시 파일을 만들고 삭제합니다.'
  }],
  ['支持 HTTPS 和 Basic 认证。凭据保存在系统安全存储中。', {
    tw: '支援 HTTPS 和 Basic 認證。登入資訊儲存在系統安全儲存中。',
    en: 'Supports HTTPS and Basic authentication. Credentials are stored in secure system storage.',
    de: 'Unterstützt HTTPS und HTTP-Basisauthentifizierung. Zugangsdaten werden im sicheren Systemspeicher abgelegt.',
    ja: 'HTTPS と Basic 認証に対応しています。認証情報はシステムの安全な領域に保存されます。',
    ko: 'HTTPS 및 기본 인증을 지원합니다. 인증 정보는 시스템 보안 저장소에 저장됩니다.'
  }],
  ['测试连接', { tw: '測試連線', en: 'Test connection', de: 'Verbindung testen', ja: '接続テスト', ko: '연결 테스트' }],
  ['快照目录', { tw: '快照目錄', en: 'Snapshot folder', de: 'Ordner für Schnappschüsse', ja: 'スナップショットの保存先', ko: '스냅샷 폴더' }],
  ['目录规则', { tw: '目錄規則', en: 'Folder path', de: 'Ordnerpfad', ja: 'フォルダの規則', ko: '폴더 규칙' }],
  ['上次成功备份', { tw: '上次成功備份', en: 'Last backup', de: 'Letzte Sicherung', ja: '前回のバックアップ成功日時', ko: '마지막 백업 성공' }],
  ['更新连接', { tw: '更新連線', en: 'Update connection', de: 'Verbindung aktualisieren', ja: '接続を更新', ko: '연결 업데이트' }],
  ['每日自动备份', { tw: '每日自動備份', en: 'Daily backups', de: 'Tägliche Sicherungen', ja: '毎日自動バックアップ', ko: '매일 자동 백업' }],
  ['正在更新', { tw: '正在更新', en: 'Updating', de: 'Wird aktualisiert', ja: '更新中', ko: '업데이트 중' }],
  ['仅在无线局域网下备份', { tw: '僅在連上 Wi-Fi 時備份', en: 'Back up over Wi-Fi only', de: 'Nur über WLAN sichern', ja: 'Wi-Fi 接続時のみバックアップ', ko: 'Wi-Fi에서만 백업' }],
  ['探索数据有变化时每天自动备份一次。系统未调度时，下次打开应用会尝试补传。', {
    tw: '探索資料有變化時每天自動備份一次。系統未排程時，下次開啟應用程式會嘗試補傳。',
    en: 'If exploration data changes, it’s backed up once a day. If the system skips a backup, the app will try again the next time you open it.',
    de: 'Geänderte Erkundungsdaten werden einmal täglich gesichert. Überspringt das System eine Sicherung, versucht es die App beim nächsten Öffnen erneut.',
    ja: '探索データに変更があれば毎日 1 回バックアップします。システムが実行しなかった場合、次回アプリを開いたときに再試行します。',
    ko: '탐색 데이터가 바뀌면 하루에 한 번 자동으로 백업합니다. 시스템이 실행하지 못한 경우 다음에 앱을 열 때 다시 시도합니다.'
  }],
  ['仅导出探索区域', { tw: '僅匯出探索區域', en: 'Export explored areas only', de: 'Nur erkundete Flächen exportieren', ja: '探索済みエリアのみ書き出す', ko: '탐색 영역만 내보내기' }],
  ['若要保留徽章、标记和逐日记录，请在下方选择一份已合并的原始 VRSS。附加数据会原样保留，新增探索只写入地图。', {
    tw: '若要保留徽章、標記和逐日記錄，請在下方選擇一份已合併的原始 VRSS。附加資料會原樣保留，新增探索只寫入地圖。',
    en: 'Choose an original VRSS you’ve already merged to keep its badges, markers and daily records. New exploration updates only the map.',
    de: 'Wähle eine bereits zusammengeführte VRSS-Originaldatei, um Abzeichen, Markierungen und Tagesdaten zu behalten. Neue Erkundungen aktualisieren nur die Karte.',
    ja: 'バッジ、マーカー、日ごとの記録を残すには、統合済みの元の VRSS を選んでください。付加データはそのまま残り、新たな探索は地図にのみ反映されます。',
    ko: '배지, 표시 및 일별 기록을 유지하려면 이미 병합한 원본 VRSS를 선택하세요. 부가 데이터는 그대로 유지되며 새 탐색 내용은 지도에만 반영됩니다.'
  }],
  ['选择 VRSS 文件', { tw: '選擇 VRSS 檔案', en: 'Choose VRSS file', de: 'VRSS-Datei wählen', ja: 'VRSS ファイルを選択', ko: 'VRSS 파일 선택' }],
  ['轨迹段', { tw: '軌跡段', en: 'Segments', de: 'Abschnitte', ja: '軌跡の区間', ko: '경로 구간' }],
  ['轨迹点', { tw: '軌跡點', en: 'Track points', de: 'Spurpunkte', ja: '軌跡の点', ko: '경로 지점' }],
  ['异常间隔分段', { tw: '異常間隔分段', en: 'Gap splits', de: 'Trennungen an Lücken', ja: '間隔異常による分割', ko: '간격 이상으로 분리' }],
  ['{0} 处', { tw: '{0} 處', en: '{0}', de: '{0}', ja: '{0} か所', ko: '{0}곳' }],
  ['已跳过异常点', { tw: '已跳過異常點', en: 'Points skipped', de: 'Übersprungene Punkte', ja: '除外した異常点', ko: '건너뛴 이상 지점' }],
  ['{0} 个', { tw: '{0} 個', en: '{0}', de: '{0}', ja: '{0} 個', ko: '{0}개' }],
  ['新增探索', { tw: '新增探索', en: 'New area', de: 'Neue Fläche', ja: '追加エリア', ko: '추가 탐색 면적' }],
  ['合并后面积', { tw: '合併後面積', en: 'Area after merge', de: 'Fläche danach', ja: '統合後の面積', ko: '병합 후 면적' }],
  ['合并后等级', { tw: '合併後等級', en: 'Level after merge', de: 'Stufe danach', ja: '統合後のレベル', ko: '병합 후 레벨' }],
  ['仅合并未探索区域。各段独立绘制，不连接断点，不保存原始轨迹。', {
    tw: '只合併尚未探索的區域。各段分開繪製，不連接中斷處，也不會儲存原始軌跡。',
    en: 'Only new areas are merged. Segments stay separate, gaps aren’t connected and the original track isn’t saved.',
    de: 'Nur neue Flächen werden übernommen. Abschnitte bleiben getrennt, Lücken bleiben offen und die ursprüngliche Spur wird nicht gespeichert.',
    ja: '未探索のエリアのみ統合します。区間は別々に描画し、途切れた部分は結びません。元の軌跡は保存しません。',
    ko: '미탐색 영역만 병합합니다. 각 구간은 따로 그리고 끊긴 부분은 연결하지 않습니다. 원본 경로는 저장하지 않습니다.'
  }],
  ['本机已探索', { tw: '本機已探索', en: 'Explored locally', de: 'Lokal erkundet', ja: '端末の探索面積', ko: '기기 탐색 면적' }],
  ['仅存档中存在', { tw: '僅存檔中存在', en: 'Archive only', de: 'Nur im Archiv', ja: 'アーカイブのみ', ko: '보관 파일에만 있음' }],
  ['仅本机存在', { tw: '僅本機存在', en: 'Local only', de: 'Nur lokal', ja: '端末のみ', ko: '기기에만 있음' }],
  ['VRSS 仅导入探索区域，不导入徽章、标记和逐日记录。后续备份为 FWSS。', {
    tw: 'VRSS 僅匯入探索區域，不匯入徽章、標記和逐日記錄。後續備份為 FWSS。',
    en: 'VRSS imports only explored areas. Badges, markers and daily records are excluded. Future backups use FWSS.',
    de: 'Aus VRSS werden nur erkundete Flächen importiert. Abzeichen, Markierungen und Tagesdaten werden ausgelassen. Künftige Sicherungen verwenden FWSS.',
    ja: 'VRSS からは探索済みエリアのみ読み込みます。バッジ、マーカー、日ごとの記録は含みません。以降は FWSS でバックアップします。',
    ko: 'VRSS에서는 탐색 영역만 가져옵니다. 배지, 표시 및 일별 기록은 제외됩니다. 이후에는 FWSS로 백업합니다.'
  }],
  ['只合并新增区域', { tw: '只合併新增區域', en: 'Merge new areas', de: 'Neue Flächen hinzufügen', ja: '新しいエリアのみ統合', ko: '새 영역만 병합' }],
  ['替换本机数据', { tw: '取代本機資料', en: 'Replace local data', de: 'Lokale Daten ersetzen', ja: '端末のデータを置き換え', ko: '기기 데이터 교체' }],
  ['恢复前会先为当前数据保存本机快照。', {
    tw: '還原前會先為目前資料儲存本機快照。',
    en: 'A local snapshot of the current data will be saved before restoring.',
    de: 'Vor der Wiederherstellung wird ein lokaler Schnappschuss der aktuellen Daten gespeichert.',
    ja: '復元前に現在のデータのスナップショットを端末に保存します。',
    ko: '복원 전에 현재 데이터의 스냅샷을 기기에 저장합니다.'
  }],

  // Wi-Fi
  ['无法读取当前 Wi-Fi 名称，请手动输入。', {
    tw: '無法讀取目前 Wi-Fi 名稱，請手動輸入。',
    en: 'Can’t read the Wi-Fi name. Enter it manually.',
    de: 'WLAN-Name kann nicht gelesen werden. Gib ihn manuell ein.',
    ja: 'Wi-Fi 名を取得できません。手動で入力してください。',
    ko: 'Wi-Fi 이름을 읽을 수 없습니다. 직접 입력하세요.'
  }],
  ['当前未连接 Wi-Fi。', { tw: '目前未連上 Wi-Fi。', en: 'No Wi-Fi connection.', de: 'Keine WLAN-Verbindung.', ja: 'Wi-Fi に接続していません。', ko: 'Wi-Fi에 연결되어 있지 않습니다.' }],
  ['请输入有效的 Wi-Fi 名称，最多 32 字节。', {
    tw: '請輸入有效的 Wi-Fi 名稱，最多 32 位元組。',
    en: 'Enter a valid Wi-Fi name of up to 32 bytes.',
    de: 'Gib einen gültigen WLAN-Namen mit höchstens 32 Byte ein.',
    ja: '32 バイト以内の有効な Wi-Fi 名を入力してください。',
    ko: '유효한 Wi-Fi 이름을 32바이트 이내로 입력하세요.'
  }],
  ['这个 Wi-Fi 已在列表中。', {
    tw: '這個 Wi-Fi 已在清單中。',
    en: 'This Wi-Fi network is already on the list.',
    de: 'Dieses WLAN steht bereits auf der Liste.',
    ja: 'この Wi-Fi は登録済みです。',
    ko: '이미 목록에 있는 Wi-Fi입니다.'
  }],
  ['连接时暂停记录', { tw: '連線時暫停記錄', en: 'Pause when connected', de: 'Bei Verbindung pausieren', ja: '接続時に記録を一時停止', ko: '연결 시 기록 일시 중지' }],
  ['连接指定 Wi-Fi 时暂停记录', {
    tw: '連上指定的 Wi-Fi 時暫停記錄',
    en: 'Pause recording on listed Wi-Fi networks',
    de: 'In aufgelisteten WLANs pausieren',
    ja: '指定の Wi-Fi に接続中は記録を一時停止',
    ko: '지정한 Wi-Fi에 연결되면 기록 일시 중지'
  }],
  ['连接列表中的 Wi-Fi 时保存进度并暂停计时，离开 5 秒后继续。手动结束后不会自动开始。', {
    tw: '連上清單中的 Wi-Fi 時會儲存進度並暫停計時，離開 5 秒後繼續。手動結束後不會自動開始。',
    en: 'Connecting to a listed network saves progress and pauses the timer. Recording resumes 5 seconds after you disconnect. It won’t restart if you stopped it manually.',
    de: 'Bei Verbindung mit einem WLAN auf der Liste wird dein Fortschritt gespeichert und der Timer angehalten. Die Aufzeichnung wird 5 Sekunden nach dem Trennen fortgesetzt, sofern du sie nicht manuell beendet hast.',
    ja: '登録した Wi-Fi に接続すると進捗を保存して計時を止め、切断から 5 秒後に再開します。手動で終了した場合は自動で再開しません。',
    ko: '목록의 Wi-Fi에 연결되면 진행 상황을 저장하고 타이머를 멈춥니다. 연결이 끊긴 5초 후에 재개합니다. 직접 종료했다면 자동으로 시작하지 않습니다.'
  }],
  ['移除 {0}', { tw: '移除 {0}', en: 'Remove {0}', de: '{0} entfernen', ja: '{0} を削除', ko: '{0} 삭제' }],
  ['添加当前 Wi-Fi', { tw: '新增目前的 Wi-Fi', en: 'Add current Wi-Fi', de: 'Aktuelles WLAN hinzufügen', ja: '現在の Wi-Fi を追加', ko: '현재 Wi-Fi 추가' }],
  ['手动输入 Wi-Fi 名称', { tw: '手動輸入 Wi-Fi 名稱', en: 'Wi-Fi name', de: 'WLAN-Name', ja: 'Wi-Fi 名を入力', ko: 'Wi-Fi 이름 입력' }],
  ['添加', { tw: '新增', en: 'Add', de: 'Hinzufügen', ja: '追加', ko: '추가' }],
  ['按名称精确匹配，区分大小写。同名网络都会生效。', {
    tw: '名稱須完全相符，英文大小寫有別。同名網路都會生效。',
    en: 'Names must match exactly, including capitalization. This applies to every network with the same name.',
    de: 'Der Name muss genau übereinstimmen, auch die Groß- und Kleinschreibung. Die Einstellung gilt für alle gleichnamigen Netzwerke.',
    ja: '大文字と小文字を区別して名前を照合します。同名のネットワークすべてに適用されます。',
    ko: '대소문자를 구분하여 이름이 정확히 일치하는 모든 네트워크에 적용합니다.'
  }],

  // Archive and database validation
  ['还没有探索数据可备份。', {
    tw: '還沒有探索資料可備份。',
    en: 'No exploration data to back up yet.',
    de: 'Noch keine Erkundungsdaten zum Sichern.',
    ja: 'バックアップする探索データがまだありません。',
    ko: '아직 백업할 탐색 데이터가 없습니다.'
  }],
  ['本机瓦片数据异常。', {
    tw: '本機瓦片資料異常。',
    en: 'Invalid local map tiles.',
    de: 'Ungültige lokale Kartenkacheln.',
    ja: '端末の地図タイルが無効です。',
    ko: '기기의 지도 타일이 올바르지 않습니다.'
  }],
  ['快照超过 100 MiB。', {
    tw: '快照超過 100 MiB。',
    en: 'Snapshot exceeds 100 MiB.',
    de: 'Schnappschuss ist größer als 100 MiB.',
    ja: 'スナップショットが 100 MiB を超えています。',
    ko: '스냅샷이 100 MiB를 초과합니다.'
  }],
  ['快照不完整。', { tw: '快照不完整。', en: 'Incomplete snapshot.', de: 'Unvollständiger Schnappschuss.', ja: 'スナップショットが不完全です。', ko: '스냅샷이 불완전합니다.' }],
  ['快照条目过多。', {
    tw: '快照條目過多。',
    en: 'Too many entries in the snapshot.',
    de: 'Zu viele Einträge im Schnappschuss.',
    ja: 'スナップショットの項目が多すぎます。',
    ko: '스냅샷 항목이 너무 많습니다.'
  }],
  ['快照目录无效。', {
    tw: '快照目錄無效。',
    en: 'Invalid snapshot directory.',
    de: 'Ungültiges Verzeichnis im Schnappschuss.',
    ja: 'スナップショットのディレクトリが無効です。',
    ko: '스냅샷 디렉터리가 올바르지 않습니다.'
  }],
  ['快照超过解压限制。', {
    tw: '快照超過解壓限制。',
    en: 'Snapshot exceeds the extraction limit.',
    de: 'Schnappschuss überschreitet das Entpacklimit.',
    ja: 'スナップショットが展開上限を超えています。',
    ko: '스냅샷이 압축 해제 한도를 초과합니다.'
  }],
  ['快照有重复条目。', {
    tw: '快照有重複條目。',
    en: 'Duplicate entries in the snapshot.',
    de: 'Doppelte Einträge im Schnappschuss.',
    ja: 'スナップショットに重複項目があります。',
    ko: '스냅샷에 중복 항목이 있습니다.'
  }],
  ['快照目录长度异常。', {
    tw: '快照目錄長度異常。',
    en: 'Invalid snapshot directory length.',
    de: 'Ungültige Verzeichnislänge im Schnappschuss.',
    ja: 'スナップショットのディレクトリ長が無効です。',
    ko: '스냅샷 디렉터리 길이가 잘못되었습니다.'
  }],
  ['瓦片长度无效。', { tw: '瓦片長度無效。', en: 'Invalid tile length.', de: 'Ungültige Kachellänge.', ja: 'タイルの長さが無効です。', ko: '타일 길이가 잘못되었습니다.' }],
  ['瓦片校验失败。', { tw: '瓦片驗證失敗。', en: 'Tile verification failed.', de: 'Kachelprüfung fehlgeschlagen.', ja: 'タイルの検証に失敗しました。', ko: '타일 검증에 실패했습니다.' }],
  ['瓦片超出限制。', {
    tw: '瓦片超出限制。',
    en: 'Tile exceeds the size limit.',
    de: 'Kachel überschreitet die zulässige Größe.',
    ja: 'タイルが上限を超えています。',
    ko: '타일이 제한을 초과합니다.'
  }],
  ['存档同时包含 FWSS 和 VRSS 数据，无法判断来源。', {
    tw: '存檔同時包含 FWSS 和 VRSS 資料，無法判斷來源。',
    en: 'This archive contains both FWSS and VRSS data. Its format is ambiguous.',
    de: 'Das Archiv enthält sowohl FWSS- als auch VRSS-Daten. Das Format ist nicht eindeutig.',
    ja: 'FWSS と VRSS の両方が含まれているため、形式を判別できません。',
    ko: 'FWSS와 VRSS 데이터가 모두 있어 형식을 확인할 수 없습니다.'
  }],
  ['未识别出 FWSS 或 VRSS 存档。', {
    tw: '未辨識出 FWSS 或 VRSS 存檔。',
    en: 'No FWSS or VRSS archive detected.',
    de: 'Kein FWSS- oder VRSS-Archiv erkannt.',
    ja: 'FWSS または VRSS が見つかりません。',
    ko: 'FWSS 또는 VRSS 보관 파일을 찾을 수 없습니다.'
  }],
  ['存档完整性校验失败。', {
    tw: '存檔完整性驗證失敗。',
    en: 'Archive integrity check failed.',
    de: 'Integritätsprüfung des Archivs fehlgeschlagen.',
    ja: 'アーカイブの整合性を確認できません。',
    ko: '보관 파일 무결성 검사에 실패했습니다.'
  }],
  ['瓦片块索引无效。', {
    tw: '瓦片塊索引無效。',
    en: 'Invalid tile block index.',
    de: 'Ungültiger Blockindex der Kachel.',
    ja: 'タイルのブロック番号が無効です。',
    ko: '타일 블록 인덱스가 올바르지 않습니다.'
  }],
  ['快照包含过多探索区域。', {
    tw: '快照包含過多探索區域。',
    en: 'Too many explored areas in this snapshot.',
    de: 'Zu viele erkundete Flächen im Schnappschuss.',
    ja: '探索済みエリアが多すぎます。',
    ko: '스냅샷에 탐색 영역이 너무 많습니다.'
  }],
  ['未找到有效的探索数据。', {
    tw: '找不到有效的探索資料。',
    en: 'No valid exploration data found.',
    de: 'Keine gültigen Erkundungsdaten gefunden.',
    ja: '有効な探索データが見つかりません。',
    ko: '유효한 탐색 데이터가 없습니다.'
  }],
  ['请选择 VRSS 原始快照。', {
    tw: '請選擇 VRSS 原始快照。',
    en: 'Select the original VRSS snapshot.',
    de: 'Wähle den ursprünglichen VRSS-Schnappschuss.',
    ja: '元の VRSS スナップショットを選んでください。',
    ko: '원본 VRSS 스냅샷을 선택하세요.'
  }],
  ['当前地图未包含这份 VRSS 的全部区域，请先合并或仅导出探索区域。', {
    tw: '目前地圖未包含這份 VRSS 的全部區域，請先合併或僅匯出探索區域。',
    en: 'This map doesn’t include every area in the VRSS. Merge it first or export explored areas only.',
    de: 'Diese Karte enthält noch nicht alle Flächen der VRSS-Datei. Führe sie zuerst zusammen oder exportiere nur erkundete Flächen.',
    ja: 'この地図には VRSS の全エリアが含まれていません。先に統合するか、探索済みエリアのみ書き出してください。',
    ko: '현재 지도에 VRSS의 모든 영역이 포함되어 있지 않습니다. 먼저 병합하거나 탐색 영역만 내보내세요.'
  }],
  ['VRSS 附加数据校验失败。', {
    tw: 'VRSS 附加資料驗證失敗。',
    en: 'Couldn’t verify additional VRSS data.',
    de: 'Zusätzliche VRSS-Daten konnten nicht geprüft werden.',
    ja: 'VRSS の付加データを検証できません。',
    ko: 'VRSS 부가 데이터 검증에 실패했습니다.'
  }],
  ['请输入 1 至 32 个字符的数据库名称。', {
    tw: '請輸入 1 至 32 個字元的資料庫名稱。',
    en: 'Enter a database name with 1 to 32 characters.',
    de: 'Gib einen Datenbanknamen mit 1 bis 32 Zeichen ein.',
    ja: 'データベース名を 1～32 文字で入力してください。',
    ko: '데이터베이스 이름은 1~32자로 입력하세요.'
  }],
  ['名称包含无效的目录字符。', {
    tw: '名稱包含無效的目錄字元。',
    en: 'The name contains characters that aren’t allowed in folder names.',
    de: 'Der Name enthält Zeichen, die in Ordnernamen nicht zulässig sind.',
    ja: 'フォルダ名に使えない文字が含まれています。',
    ko: '폴더 이름에 사용할 수 없는 문자가 있습니다.'
  }],
  ['Primary 是主数据库的备份目录。', {
    tw: 'Primary 是主資料庫的備份目錄。',
    en: 'Primary is reserved for the main database’s backups.',
    de: '„Primary“ ist für Sicherungen der Hauptdatenbank reserviert.',
    ja: 'Primary はメインデータベースのバックアップ用です。',
    ko: 'Primary는 기본 데이터베이스의 백업 폴더입니다.'
  }],
  ['已有同名数据库，请更换名称。', {
    tw: '已有同名資料庫，請更換名稱。',
    en: 'This database name is taken. Try another.',
    de: 'Dieser Datenbankname ist vergeben. Wähle einen anderen.',
    ja: '同名のデータベースがあります。別の名前を入力してください。',
    ko: '같은 이름의 데이터베이스가 있습니다. 다른 이름을 입력하세요.'
  }],
  ['数据库标识无效。', { tw: '資料庫識別碼無效。', en: 'Invalid database ID.', de: 'Ungültige Datenbank-ID.', ja: 'データベース ID が無効です。', ko: '데이터베이스 ID가 올바르지 않습니다.' }],

  // WebDAV
  ['目录不能包含相对路径。', {
    tw: '目錄不能包含相對路徑。',
    en: 'The folder can’t contain relative paths.',
    de: 'Der Ordner darf keine relativen Pfade enthalten.',
    ja: '相対パスは使えません。',
    ko: '상대 경로를 사용할 수 없습니다.'
  }],
  ['请填写完整的 HTTPS WebDAV 地址，账号和密码请分开填写。', {
    tw: '請輸入完整的 HTTPS WebDAV 網址，帳號與密碼請分開輸入。',
    en: 'Enter the full HTTPS WebDAV URL. Enter your account and password separately.',
    de: 'Gib die vollständige HTTPS-Adresse für WebDAV ein. Gib Konto und Passwort separat ein.',
    ja: 'WebDAV の HTTPS アドレスを省略せずに入力してください。アカウントとパスワードは別々に入力してください。',
    ko: 'WebDAV의 전체 HTTPS 주소를 입력하세요. 계정과 비밀번호는 따로 입력하세요.'
  }],
  ['请填写账号和应用密码。', {
    tw: '請填寫帳號和應用程式密碼。',
    en: 'Enter your account and app password.',
    de: 'Gib Konto und App-Passwort ein.',
    ja: 'アカウントとアプリ用パスワードを入力してください。',
    ko: '계정과 앱 비밀번호를 입력하세요.'
  }],
  ['服务器地址无效。', { tw: '伺服器網址無效。', en: 'Invalid server URL.', de: 'Ungültige Serveradresse.', ja: 'サーバーアドレスが無効です。', ko: '서버 주소가 올바르지 않습니다.' }],
  ['账号或应用密码无效，请重新连接。', {
    tw: '帳號或應用程式密碼無效，請重新連線。',
    en: 'Invalid account or app password. Reconnect to WebDAV.',
    de: 'Konto oder App-Passwort ungültig. Verbinde dich erneut mit WebDAV.',
    ja: 'アカウントまたはアプリ用パスワードが無効です。再接続してください。',
    ko: '계정 또는 앱 비밀번호가 올바르지 않습니다. 다시 연결하세요.'
  }],
  ['当前账号无权访问此目录，请检查读写权限。', {
    tw: '目前帳號無權存取此目錄，請檢查讀寫權限。',
    en: 'This account can’t access the folder. Check read and write permissions.',
    de: 'Dieses Konto hat keinen Zugriff auf den Ordner. Prüfe die Lese- und Schreibrechte.',
    ja: 'このアカウントではフォルダにアクセスできません。読み書きの権限を確認してください。',
    ko: '이 계정으로 폴더에 접근할 수 없습니다. 읽기 및 쓰기 권한을 확인하세요.'
  }],
  ['未找到远程目录或文件。', {
    tw: '找不到遠端目錄或檔案。',
    en: 'Remote file or folder not found.',
    de: 'Datei oder Ordner auf dem Server nicht gefunden.',
    ja: 'サーバー上にフォルダまたはファイルが見つかりません。',
    ko: '서버에서 폴더 또는 파일을 찾을 수 없습니다.'
  }],
  ['该地址不支持所需的 WebDAV 操作。', {
    tw: '該網址不支援所需的 WebDAV 操作。',
    en: 'This URL doesn’t support the required WebDAV operation.',
    de: 'Diese Adresse unterstützt den erforderlichen WebDAV-Vorgang nicht.',
    ja: 'このアドレスは必要な WebDAV 操作に対応していません。',
    ko: '이 주소는 필요한 WebDAV 작업을 지원하지 않습니다.'
  }],
  ['服务器请求频率受限，请稍后重试。', {
    tw: '伺服器請求頻率受限，請稍後重試。',
    en: 'Too many requests. Try again later.',
    de: 'Zu viele Anfragen. Versuche es später erneut.',
    ja: 'リクエストが多すぎます。しばらくしてからお試しください。',
    ko: '요청이 너무 많습니다. 잠시 후 다시 시도하세요.'
  }],
  ['远程空间不足，请清理后重试。', {
    tw: '遠端空間不足，請清理後重試。',
    en: 'Free up space on the server and try again.',
    de: 'Gib Speicherplatz auf dem Server frei und versuche es erneut.',
    ja: 'サーバーの空き容量を増やしてから再試行してください。',
    ko: '서버 공간을 확보한 후 다시 시도하세요.'
  }],
  ['服务端未返回有效目录。', {
    tw: '伺服器未返回有效目錄。',
    en: 'The server didn’t return a valid folder listing.',
    de: 'Der Server hat keine gültige Ordnerliste zurückgegeben.',
    ja: 'サーバーから有効なフォルダ一覧が返されませんでした。',
    ko: '서버가 유효한 폴더 목록을 반환하지 않았습니다.'
  }],
  ['快照文件名不正确。', {
    tw: '快照檔名不正確。',
    en: 'Invalid snapshot filename.',
    de: 'Ungültiger Dateiname für den Schnappschuss.',
    ja: 'スナップショットのファイル名が無効です。',
    ko: '스냅샷 파일 이름이 올바르지 않습니다.'
  }],
  ['文件回读校验失败，请检查服务器。', {
    tw: '檔案回讀驗證失敗，請檢查伺服器。',
    en: 'The downloaded file didn’t match the upload. Check your server.',
    de: 'Die heruntergeladene Datei weicht von der hochgeladenen ab. Prüfe den Server.',
    ja: '再読み込みしたファイルが一致しません。サーバーを確認してください。',
    ko: '다시 읽은 파일이 일치하지 않습니다. 서버를 확인하세요.'
  }],
  ['测试文件清理失败，请检查目录权限。', {
    tw: '測試檔案清理失敗，請檢查目錄權限。',
    en: 'Couldn’t remove the test file. Check folder permissions.',
    de: 'Testdatei konnte nicht entfernt werden. Prüfe die Ordnerberechtigungen.',
    ja: 'テストファイルを削除できません。フォルダの権限を確認してください。',
    ko: '테스트 파일을 삭제할 수 없습니다. 폴더 권한을 확인하세요.'
  }],

  // Map edits and GPX
  ['路线超过 25 万个点，请分段保存。', {
    tw: '路線超過 25 萬個點，請分段儲存。',
    en: 'The route exceeds 250,000 points. Save it in sections.',
    de: 'Die Route hat mehr als 250.000 Punkte. Speichere sie in Abschnitten.',
    ja: 'ルートが 25 万点を超えています。分けて保存してください。',
    ko: '경로가 25만 지점을 초과합니다. 구간별로 저장하세요.'
  }],
  ['绘制位置超出地图。', {
    tw: '繪製位置超出地圖。',
    en: 'Drawing outside the map.',
    de: 'Zeichnung außerhalb der Karte.',
    ja: '描画位置が地図の範囲外です。',
    ko: '그리는 위치가 지도 밖에 있습니다.'
  }],
  ['请放大地图后再擦除。', {
    tw: '請放大地圖後再擦除。',
    en: 'Zoom in before erasing.',
    de: 'Zoome vor dem Radieren heran.',
    ja: '地図を拡大してから消去してください。',
    ko: '지도를 확대한 후 지우세요.'
  }],
  ['这一笔过长，请分段擦除。', {
    tw: '這一筆過長，請分段擦除。',
    en: 'Stroke too long. Erase in shorter strokes.',
    de: 'Strich zu lang. Radiere in kürzeren Zügen.',
    ja: '一筆が長すぎます。分けて消去してください。',
    ko: '한 번에 지우는 거리가 너무 깁니다. 나누어 지우세요.'
  }],
  ['擦除范围超出地图。', { tw: '擦除範圍超出地圖。', en: 'Eraser outside the map.', de: 'Radierer außerhalb der Karte.', ja: '消去範囲が地図の外です。', ko: '지울 영역이 지도 밖에 있습니다.' }],
  ['地图视野已变化，请重新擦除。', {
    tw: '地圖範圍已變更，請重新擦除。',
    en: 'The map moved. Try erasing again.',
    de: 'Die Karte hat sich bewegt. Radiere erneut.',
    ja: '地図が移動しました。もう一度消去してください。',
    ko: '지도가 이동했습니다. 다시 지우세요.'
  }],
  ['轨迹跨度过大，请分成多个 GPX 文件。', {
    tw: '軌跡跨度過大，請分成多個 GPX 檔案。',
    en: 'The track spans too far. Split it into multiple GPX files.',
    de: 'Die Spur ist zu lang. Teile sie auf mehrere GPX-Dateien auf.',
    ja: '軌跡が長すぎます。複数の GPX ファイルに分割してください。',
    ko: '경로가 너무 깁니다. 여러 GPX 파일로 나누세요.'
  }],
  ['轨迹覆盖过大，请拆分 GPX 文件。', {
    tw: '軌跡覆蓋過大，請拆分 GPX 檔案。',
    en: 'The track covers too much area. Split the GPX file.',
    de: 'Die Spur deckt eine zu große Fläche ab. Teile die GPX-Datei auf.',
    ja: '軌跡の範囲が広すぎます。GPX ファイルを分割してください。',
    ko: '경로 범위가 너무 넓습니다. GPX 파일을 나누세요.'
  }],
  ['轨迹坐标缺失或超出可绘制范围。', {
    tw: '軌跡座標缺失或超出可繪製範圍。',
    en: 'Track coordinates are missing or outside the map.',
    de: 'Spurkoordinaten fehlen oder liegen außerhalb der Karte.',
    ja: '軌跡の座標がないか、描画範囲外です。',
    ko: '경로 좌표가 없거나 그릴 수 있는 범위를 벗어났습니다.'
  }],
  ['没有可导出的路线。', { tw: '沒有可匯出的路線。', en: 'No route to export.', de: 'Keine Route zum Exportieren.', ja: '書き出せるルートがありません。', ko: '내보낼 경로가 없습니다.' }],
  ['路线段缺少坐标。', {
    tw: '路線段缺少座標。',
    en: 'A route segment is missing coordinates.',
    de: 'In einem Routenabschnitt fehlen Koordinaten.',
    ja: '座標がないルート区間があります。',
    ko: '경로 구간에 좌표가 없습니다.'
  }],
  ['轨迹超过 25 万个点，请拆分路线。', {
    tw: '軌跡超過 25 萬個點，請拆分路線。',
    en: 'The track exceeds 250,000 points. Split the route.',
    de: 'Die Spur hat mehr als 250.000 Punkte. Teile die Route auf.',
    ja: '軌跡が 25 万点を超えています。ルートを分割してください。',
    ko: '경로가 25만 지점을 초과합니다. 경로를 나누세요.'
  }],
  ['轨迹坐标超出可绘制范围。', {
    tw: '軌跡座標超出可繪製範圍。',
    en: 'Track coordinates are outside the map.',
    de: 'Spurkoordinaten liegen außerhalb der Karte.',
    ja: '軌跡の座標が描画範囲外です。',
    ko: '경로 좌표가 그릴 수 있는 범위를 벗어났습니다.'
  }],
  ['GPX 文件不能超过 24 MiB。', {
    tw: 'GPX 檔案不能超過 24 MiB。',
    en: 'GPX files can’t exceed 24 MiB.',
    de: 'GPX-Dateien dürfen höchstens 24 MiB groß sein.',
    ja: 'GPX ファイルの上限は 24 MiB です。',
    ko: 'GPX 파일은 24 MiB를 초과할 수 없습니다.'
  }],
  ['不支持包含 DTD 的 GPX 文件。', {
    tw: '不支援包含 DTD 的 GPX 檔案。',
    en: 'GPX files with a DTD aren’t supported.',
    de: 'GPX-Dateien mit DTD werden nicht unterstützt.',
    ja: 'DTD を含む GPX は使用できません。',
    ko: 'DTD가 포함된 GPX 파일은 지원하지 않습니다.'
  }],
  ['GPX 文件的 XML 格式无效。', {
    tw: 'GPX 檔案的 XML 格式無效。',
    en: 'Invalid GPX XML.',
    de: 'Ungültiges GPX-XML.',
    ja: 'GPX の XML 形式が無効です。',
    ko: 'GPX 파일의 XML 형식이 올바르지 않습니다.'
  }],
  ['请选择有效的 GPX 文件。', {
    tw: '請選擇有效的 GPX 檔案。',
    en: 'Choose a valid GPX file.',
    de: 'Wähle eine gültige GPX-Datei.',
    ja: '有効な GPX ファイルを選んでください。',
    ko: '유효한 GPX 파일을 선택하세요.'
  }],
  ['GPX 层级过多。', {
    tw: 'GPX 層級過多。',
    en: 'GPX nesting is too deep.',
    de: 'Die GPX-Struktur ist zu tief verschachtelt.',
    ja: 'GPX の階層が深すぎます。',
    ko: 'GPX의 중첩 단계가 너무 많습니다.'
  }],
  ['轨迹超过 25 万个点，请拆分文件。', {
    tw: '軌跡超過 25 萬個點，請拆分檔案。',
    en: 'The track exceeds 250,000 points. Split the file.',
    de: 'Die Spur hat mehr als 250.000 Punkte. Teile die Datei auf.',
    ja: '軌跡が 25 万点を超えています。ファイルを分割してください。',
    ko: '경로가 25만 지점을 초과합니다. 파일을 나누세요.'
  }],
  ['轨迹点时间无效，请检查 GPX 文件。', {
    tw: '軌跡點時間無效，請檢查 GPX 檔案。',
    en: 'Invalid track point time. Check the GPX file.',
    de: 'Ungültige Zeitangabe für einen Spurpunkt. Prüfe die GPX-Datei.',
    ja: '軌跡の時刻が無効です。GPX ファイルを確認してください。',
    ko: '경로 지점의 시간이 올바르지 않습니다. GPX 파일을 확인하세요.'
  }],
  ['未找到轨迹或路线，独立航点不会用于消雾。', {
    tw: '找不到軌跡或路線，獨立航點不會用於消霧。',
    en: 'No tracks or routes found. Standalone waypoints don’t clear fog.',
    de: 'Keine Spuren oder Routen gefunden. Einzelne Wegpunkte lichten keinen Nebel.',
    ja: '軌跡やルートがありません。単独の地点では霧は晴れません。',
    ko: '트랙이나 경로가 없습니다. 개별 지점만으로는 안개가 걷히지 않습니다.'
  }],
  ['本机快照数据不完整。', {
    tw: '本機快照資料不完整。',
    en: 'Incomplete local snapshot.',
    de: 'Unvollständiger lokaler Schnappschuss.',
    ja: '端末のスナップショットが不完全です。',
    ko: '기기 스냅샷이 불완전합니다.'
  }],

  // Progress rings
  ['100% 一圈', { tw: '100% 一圈', en: '100% per lap', de: '100\u00a0% pro Runde', ja: '100% で 1 周', ko: '100%에 한 바퀴' }],
  ['{0}/颗', { tw: '{0}/顆', en: '{0}/dot', de: '{0}/Punkt', ja: '{0}/個', ko: '점당 {0}' }],
  ['{0}/圈', { tw: '{0}/圈', en: '{0}/lap', de: '{0}/Runde', ja: '{0}/周', ko: '{0}/바퀴' }],
  ['约{0}/圈', { tw: '約{0}/圈', en: '~{0}/lap', de: 'ca. {0}/Runde', ja: '約{0}/周', ko: '약 {0}/바퀴' }],
  ['每新增 {0} 点亮一颗', { tw: '每新增 {0} 點亮一顆', en: 'One dot per {0}', de: 'Ein Punkt je {0}', ja: '{0} ごとに 1 個点灯', ko: '{0}마다 점 1개 켜짐' }],
  ['上次点亮 {0} 颗', {
    tw: '上次點亮 {0} 顆',
    en: 'Last session · {0} dots',
    one: 'Last session · {0} dot',
    de: 'Letzte Sitzung · {0} Punkte',
    deOne: 'Letzte Sitzung · {0} Punkt',
    ja: '前回は {0} 個点灯',
    ko: '이전 기록 점 {0}개'
  }],
  ['本次 {0} 颗 · 距下一颗 {1}', {
    tw: '本次 {0} 顆 · 距下一顆 {1}',
    en: '{0} dots · {1} to next',
    one: '{0} dot · {1} to next',
    de: '{0} Punkte · noch {1} bis zum nächsten Punkt',
    deOne: '{0} Punkt · noch {1} bis zum nächsten Punkt',
    ja: '今回 {0} 個 · 次まで {1}',
    ko: '이번 기록 점 {0}개 · 다음 점까지 {1}'
  }],
  ['本级最后一圈', { tw: '本級最後一圈', en: 'Last lap of this level', de: 'Letzte Runde dieser Stufe', ja: 'このレベルの最終周', ko: '현재 레벨의 마지막 바퀴' }],
  ['距下一圈还差 {0}', { tw: '距下一圈還差 {0}', en: '{0} to next lap', de: 'Noch {0} bis zur nächsten Runde', ja: '次の周まであと {0}', ko: '다음 바퀴까지 {0}' }],

  // Files and routing
  ['WebDAV 请求失败（HTTP {0}）。', {
    tw: 'WebDAV 請求失敗（HTTP {0}）。',
    en: 'WebDAV request failed (HTTP {0}).',
    de: 'WebDAV-Anfrage fehlgeschlagen (HTTP {0}).',
    ja: 'WebDAV リクエストに失敗しました（HTTP {0}）。',
    ko: 'WebDAV 요청에 실패했습니다(HTTP {0}).'
  }],
  ['文件为空或超过 {0} MiB。', {
    tw: '檔案為空或超過 {0} MiB。',
    en: 'File is empty or exceeds {0} MiB.',
    de: 'Datei ist leer oder größer als {0} MiB.',
    ja: 'ファイルが空か {0} MiB を超えています。',
    ko: '파일이 비어 있거나 {0} MiB를 초과합니다.'
  }],
  ['存档瓦片文件名无效', {
    tw: '存檔瓦片檔名無效',
    en: 'Invalid archive tile filename',
    de: 'Ungültiger Dateiname für eine Archivkachel',
    ja: 'アーカイブのタイル名が無効です',
    ko: '보관 파일의 타일 이름이 올바르지 않습니다'
  }],
  ['路线超出地图范围。', {
    tw: '路線超出地圖範圍。',
    en: 'The route extends beyond the map.',
    de: 'Die Route reicht über die Karte hinaus.',
    ja: 'ルートが地図の範囲外です。',
    ko: '경로가 지도 범위를 벗어났습니다.'
  }],
  ['未找到可用路线，请调整选点。', {
    tw: '找不到可用路線，請調整選點。',
    en: 'No usable route found. Adjust the points.',
    de: 'Keine nutzbare Route gefunden. Passe die Punkte an.',
    ja: '利用できるルートがありません。地点を変更してください。',
    ko: '이용할 수 있는 경로가 없습니다. 지점을 변경하세요.'
  }],
  ['请选择地图范围内的地点。', {
    tw: '請選擇地圖範圍內的地點。',
    en: 'Choose a point on the map.',
    de: 'Wähle einen Punkt auf der Karte.',
    ja: '地図の範囲内で地点を選んでください。',
    ko: '지도 범위 안에서 지점을 선택하세요.'
  }],
  ['两点太近，请重新选点。', {
    tw: '兩點太近，請重新選點。',
    en: 'Points too close together. Choose another point.',
    de: 'Punkte liegen zu nah beieinander. Wähle einen anderen Punkt.',
    ja: '2 地点が近すぎます。別の地点を選んでください。',
    ko: '두 지점이 너무 가깝습니다. 다른 지점을 선택하세요.'
  }],
  ['未找到路线，请调整选点。', {
    tw: '找不到路線，請調整選點。',
    en: 'No route found. Adjust the points.',
    de: 'Keine Route gefunden. Passe die Punkte an.',
    ja: 'ルートが見つかりません。地点を変更してください。',
    ko: '경로를 찾을 수 없습니다. 지점을 변경하세요.'
  }],
  ['未找到不含地铁的公交路线，请调整选点。', {
    tw: '找不到不含捷運的公車路線，請調整選點。',
    en: 'No bus route without the metro found. Adjust the points.',
    de: 'Keine Busverbindung ohne U-Bahn gefunden. Passe die Punkte an.',
    ja: '地下鉄を使わないバスルートがありません。地点を変更してください。',
    ko: '지하철을 이용하지 않는 버스 경로가 없습니다. 지점을 변경하세요.'
  }],
  ['路线坐标转换不完整。', {
    tw: '路線座標轉換不完整。',
    en: 'Incomplete route coordinate conversion.',
    de: 'Routenkoordinaten nur teilweise umgerechnet.',
    ja: 'ルートの一部の座標を変換できません。',
    ko: '일부 경로 좌표를 변환하지 못했습니다.'
  }],
  ['路线坐标转换失败。', {
    tw: '路線座標轉換失敗。',
    en: 'Couldn’t convert route coordinates.',
    de: 'Routenkoordinaten konnten nicht umgerechnet werden.',
    ja: 'ルートの座標を変換できません。',
    ko: '경로 좌표를 변환할 수 없습니다.'
  }],
  ['路线坐标校验失败，请调整选点。', {
    tw: '路線座標驗證失敗，請調整選點。',
    en: 'Couldn’t verify route coordinates. Adjust the points.',
    de: 'Routenkoordinaten konnten nicht geprüft werden. Passe die Punkte an.',
    ja: 'ルートの座標を確認できません。地点を変更してください。',
    ko: '경로 좌표를 확인할 수 없습니다. 지점을 변경하세요.'
  }],

  // Directions
  ['等待定位', { tw: '等待定位', en: 'Waiting for location', de: 'Warten auf Standort', ja: '測位待ち', ko: '위치 대기 중' }],
  ['等待精准定位', { tw: '等待精準定位', en: 'Waiting for a precise fix', de: 'Warten auf genaue Ortung', ja: '高精度の測位待ち', ko: '정확한 위치 대기 중' }],
  ['{0} 分钟', { tw: '{0} 分鐘', en: '{0}\u00a0min', de: '{0}\u00a0min', ja: '{0}分', ko: '{0}분' }],
  ['{0} 小时 {1} 分', { tw: '{0} 小時 {1} 分', en: '{0}\u00a0h {1}\u00a0min', de: '{0}\u00a0h {1}\u00a0min', ja: '{0}時間{1}分', ko: '{0}시간 {1}분' }],
  ['{0} 小时', { tw: '{0} 小時', en: '{0}\u00a0h', de: '{0}\u00a0h', ja: '{0}時間', ko: '{0}시간' }],
  ['北', { tw: '北', en: 'N', de: 'N', ja: '北', ko: '북' }],
  ['东北', { tw: '東北', en: 'NE', de: 'NO', ja: '北東', ko: '북동' }],
  ['东', { tw: '東', en: 'E', de: 'O', ja: '東', ko: '동' }],
  ['东南', { tw: '東南', en: 'SE', de: 'SO', ja: '南東', ko: '남동' }],
  ['南', { tw: '南', en: 'S', de: 'S', ja: '南', ko: '남' }],
  ['西南', { tw: '西南', en: 'SW', de: 'SW', ja: '南西', ko: '남서' }],
  ['西', { tw: '西', en: 'W', de: 'W', ja: '西', ko: '서' }],
  ['西北', { tw: '西北', en: 'NW', de: 'NW', ja: '北西', ko: '북서' }],
  ['向{0} {1}', { tw: '向{0} {1}', en: 'Head {0} for {1}', de: '{1} Richtung {0}', ja: '{0}へ {1}', ko: '{0}쪽으로 {1}' }],
  ['前往下一段', { tw: '前往下一段', en: 'Join the next leg', de: 'Zum nächsten Abschnitt wechseln', ja: '次の区間へ', ko: '다음 구간으로 이동' }],
  ['掉头', { tw: '迴轉', en: 'Make a U-turn', de: 'Wenden', ja: 'Uターン', ko: '유턴' }],
  ['右转', { tw: '右轉', en: 'Turn right', de: 'Rechts abbiegen', ja: '右折', ko: '우회전' }],
  ['左转', { tw: '左轉', en: 'Turn left', de: 'Links abbiegen', ja: '左折', ko: '좌회전' }],
  ['路线缺少有效路段，请重新规划。', {
    tw: '路線缺少有效路段，請重新規劃。',
    en: 'No valid route segments. Plan the route again.',
    de: 'Keine gültigen Routenabschnitte. Plane die Route erneut.',
    ja: '有効な区間がありません。ルートを再検索してください。',
    ko: '유효한 구간이 없습니다. 경로를 다시 탐색하세요.'
  }],
  ['{0} 后下车', { tw: '{0} 後下車', en: 'Get off in {0}', de: 'In {0} aussteigen', ja: '{0} 先で下車', ko: '{0} 후 하차' }],
  ['步行 {0} · 乘{1}', { tw: '步行 {0} · 搭乘{1}', en: 'Walk {0} · Take {1}', de: '{0} zu Fuß · {1} nehmen', ja: '徒歩 {0} · {1} に乗車', ko: '도보 {0} · {1} 승차' }],
  ['步行 {0} 至途经点', { tw: '步行 {0} 至途經點', en: 'Walk {0} to waypoint', de: '{0} zu Fuß zum Zwischenziel', ja: '経由地まで徒歩 {0}', ko: '경유지까지 도보 {0}' }],
  ['步行 {0} 至终点', { tw: '步行 {0} 至終點', en: 'Walk {0} to destination', de: '{0} zu Fuß zum Ziel', ja: '目的地まで徒歩 {0}', ko: '목적지까지 도보 {0}' }],
  ['{0} 后{1}', { tw: '{0} 後{1}', en: '{1} in {0}', de: 'In {0} {1}', ja: '{0} 先で{1}', ko: '{0} 후 {1}' }],
  ['沿线前往终点', { tw: '沿線前往終點', en: 'Continue to destination', de: 'Weiter zum Ziel', ja: 'ルートに沿って目的地へ', ko: '경로를 따라 목적지로 이동' }],
  ['接近终点', { tw: '接近終點', en: 'Near destination', de: 'Ziel in der Nähe', ja: 'まもなく目的地', ko: '목적지 근처' }],

  // Location diagnostics
  ['北斗', { tw: '北斗', en: 'BeiDou', de: 'BeiDou', ja: '北斗', ko: '베이더우' }],
  ['没有可对比的快照。', {
    tw: '沒有可比較的快照。',
    en: 'No snapshots to compare.',
    de: 'Keine Schnappschüsse zum Vergleichen.',
    ja: '比較できるスナップショットがありません。',
    ko: '비교할 스냅샷이 없습니다.'
  }],
  ['请选择另一份快照。', {
    tw: '請選擇另一份快照。',
    en: 'Choose a different snapshot.',
    de: 'Wähle einen anderen Schnappschuss.',
    ja: '別のスナップショットを選んでください。',
    ko: '다른 스냅샷을 선택하세요.'
  }],
  ['速度', { tw: '速度', en: 'Speed', de: 'Tempo', ja: '速度', ko: '속도' }],
  ['海拔', { tw: '海拔', en: 'Altitude', de: 'Höhe', ja: '標高', ko: '고도' }],
  ['航向', { tw: '航向', en: 'Heading', de: 'Richtung', ja: '進行方向', ko: '진행 방향' }],
  ['未知', { tw: '未知', en: 'Unknown', de: 'Unbekannt', ja: '不明', ko: '알 수 없음' }],
  ['等待卫星定位', { tw: '等待衛星定位', en: 'Waiting for satellites', de: 'Warten auf Satelliten', ja: '衛星測位待ち', ko: '위성 위치 대기 중' }],
  ['精度高', { tw: '精度高', en: 'High accuracy', de: 'Sehr hohe Genauigkeit', ja: '精度が高い', ko: '정확도 높음' }],
  ['精度良好', { tw: '精度良好', en: 'Good accuracy', de: 'Gute Genauigkeit', ja: '精度良好', ko: '정확도 양호' }],
  ['精度一般', { tw: '精度一般', en: 'Fair accuracy', de: 'Mittlere Genauigkeit', ja: '精度普通', ko: '정확도 보통' }],
  ['精度低', { tw: '精度低', en: 'Low accuracy', de: 'Geringe Genauigkeit', ja: '精度が低い', ko: '정확도 낮음' }],
  ['卫星信号未知', { tw: '衛星訊號未知', en: 'Signal unknown', de: 'Signal unbekannt', ja: '衛星信号不明', ko: '위성 신호 미상' }],
  ['信号强', { tw: '訊號強', en: 'Strong signal', de: 'Starkes Signal', ja: '信号が強い', ko: '신호 강함' }],
  ['信号良好', { tw: '訊號良好', en: 'Good signal', de: 'Gutes Signal', ja: '信号良好', ko: '신호 양호' }],
  ['信号一般', { tw: '訊號一般', en: 'Fair signal', de: 'Mäßiges Signal', ja: '信号普通', ko: '신호 보통' }],
  ['信号弱', { tw: '訊號弱', en: 'Weak signal', de: 'Schwaches Signal', ja: '信号が弱い', ko: '신호 약함' }],
  ['定位误差超过 {0}', { tw: '定位誤差超過 {0}', en: 'Location error over {0}', de: 'Standortabweichung über {0}', ja: '測位誤差が {0} を超過', ko: '위치 오차 {0} 초과' }],
  ['时间异常', { tw: '時間異常', en: 'Invalid timestamp', de: 'Ungültiger Zeitstempel', ja: '時刻が無効', ko: '시간 오류' }],
  ['位置无效', { tw: '位置無效', en: 'Invalid position', de: 'Ungültige Position', ja: '位置が無効', ko: '유효하지 않은 위치' }],
  ['重复或乱序定位', { tw: '重複或亂序定位', en: 'Duplicate or out-of-order fix', de: 'Doppelte oder verspätete Ortung', ja: '重複または順序が逆の測位点', ko: '중복되거나 순서가 바뀐 위치' }],
  ['仅记录卫星定位', { tw: '僅記錄衛星定位', en: 'Satellite fixes only', de: 'Nur Satellitenortung', ja: '衛星測位のみ記録', ko: '위성 위치만 기록' }],
  ['网络或室内定位误差超过 {0}', {
    tw: '網路或室內定位誤差超過 {0}',
    en: 'Network or indoor error over {0}',
    de: 'Abweichung bei Netzwerk- oder Innenraumortung über {0}',
    ja: 'ネットワークまたは屋内測位の誤差が {0} を超過',
    ko: '네트워크 또는 실내 위치 오차 {0} 초과'
  }],
  ['等待网络或室内定位确认', {
    tw: '等待網路或室內定位確認',
    en: 'Waiting for a second network or indoor fix',
    de: 'Warten auf zweite Netzwerk- oder Innenraumortung',
    ja: 'ネットワークまたは屋内測位の確認待ち',
    ko: '네트워크 또는 실내 위치 확인 대기 중'
  }],
  ['速度或方向不连续', {
    tw: '速度或方向不連續',
    en: 'Inconsistent speed or heading',
    de: 'Tempo oder Richtung unplausibel',
    ja: '速度または方向が不連続',
    ko: '속도 또는 방향이 일치하지 않음'
  }],
  ['超出速度上限', { tw: '超出速度上限', en: 'Speed limit exceeded', de: 'Geschwindigkeitsgrenze überschritten', ja: '速度の上限を超過', ko: '속도 제한 초과' }],

  // Backup and map services
  ['服务器发生重定向，请填写最终的 HTTPS 地址。', {
    tw: '伺服器已重新導向，請輸入最終的 HTTPS 網址。',
    en: 'The server redirected the request. Enter the final HTTPS URL.',
    de: 'Der Server hat die Anfrage umgeleitet. Gib die endgültige HTTPS-Adresse ein.',
    ja: '転送先の HTTPS アドレスを入力してください。',
    ko: '서버가 요청을 리디렉션했습니다. 최종 HTTPS 주소를 입력하세요.'
  }],
  ['服务器证书验证失败。', {
    tw: '伺服器憑證驗證失敗。',
    en: 'Server certificate verification failed.',
    de: 'Serverzertifikat konnte nicht geprüft werden.',
    ja: 'サーバー証明書の検証に失敗しました。',
    ko: '서버 인증서 검증에 실패했습니다.'
  }],
  ['无法访问 WebDAV，请检查网络和服务器地址后重试。', {
    tw: '無法存取 WebDAV，請檢查網路和伺服器網址後重試。',
    en: 'Can’t reach WebDAV. Check your connection and server URL.',
    de: 'WebDAV nicht erreichbar. Prüfe die Verbindung und die Serveradresse.',
    ja: 'WebDAV に接続できません。通信状況とサーバーアドレスを確認してください。',
    ko: 'WebDAV에 연결할 수 없습니다. 네트워크와 서버 주소를 확인하고 다시 시도하세요.'
  }],
  ['WebDAV 目标已变化，请重新连接。', {
    tw: 'WebDAV 目標已變更，請重新連線。',
    en: 'WebDAV destination changed. Reconnect to WebDAV.',
    de: 'WebDAV-Ziel geändert. Verbinde dich erneut mit WebDAV.',
    ja: 'WebDAV の接続先が変わりました。再接続してください。',
    ko: 'WebDAV 대상이 변경되었습니다. 다시 연결하세요.'
  }],
  ['数据库或连接已变化，请重新打开备份历史。', {
    tw: '資料庫或連線已變更，請重新開啟備份記錄。',
    en: 'Database or connection changed. Reopen backup history.',
    de: 'Datenbank oder Verbindung geändert. Öffne den Sicherungsverlauf erneut.',
    ja: 'データベースまたは接続が変わりました。バックアップ履歴を開き直してください。',
    ko: '데이터베이스 또는 연결이 변경되었습니다. 백업 기록을 다시 여세요.'
  }],
  ['正在读取基准快照', { tw: '正在讀取基準快照', en: 'Reading start snapshot', de: 'Erster Schnappschuss wird gelesen', ja: '基準のスナップショットを読み込み中', ko: '기준 스냅샷 불러오는 중' }],
  ['正在读取对照快照', { tw: '正在讀取對照快照', en: 'Reading end snapshot', de: 'Letzter Schnappschuss wird gelesen', ja: '比較先のスナップショットを読み込み中', ko: '비교 스냅샷 불러오는 중' }],
  ['正在比对地图', { tw: '正在比對地圖', en: 'Comparing maps', de: 'Karten werden verglichen', ja: '地図を比較中', ko: '지도 비교 중' }],
  ['数据库或连接已变化，请重新预览。', {
    tw: '資料庫或連線已變更，請重新預覽。',
    en: 'Database or connection changed. Preview again.',
    de: 'Datenbank oder Verbindung geändert. Öffne die Vorschau erneut.',
    ja: 'データベースまたは接続が変わりました。再度プレビューしてください。',
    ko: '데이터베이스 또는 연결이 변경되었습니다. 다시 미리 보세요.'
  }],
  ['系统暂时无法启用定时备份，请稍后重试。', {
    tw: '系統暫時無法啟用排程備份，請稍後重試。',
    en: 'The system couldn’t schedule backups. Try again later.',
    de: 'Das System konnte keine Sicherungen planen. Versuche es später erneut.',
    ja: '定期バックアップを設定できません。しばらくしてからお試しください。',
    ko: '예약 백업을 설정할 수 없습니다. 잠시 후 다시 시도하세요.'
  }],
  ['WebDAV 目标已变化，请重新确认。', {
    tw: 'WebDAV 目標已變更，請重新確認。',
    en: 'WebDAV destination changed. Confirm it again.',
    de: 'WebDAV-Ziel geändert. Bestätige es erneut.',
    ja: 'WebDAV の接続先が変わりました。再確認してください。',
    ko: 'WebDAV 대상이 변경되었습니다. 다시 확인하세요.'
  }],
  ['正在更新 WebDAV 连接，请稍后再试。', {
    tw: '正在更新 WebDAV 連線，請稍後再試。',
    en: 'Updating WebDAV connection. Try again later.',
    de: 'WebDAV-Verbindung wird aktualisiert. Versuche es später erneut.',
    ja: 'WebDAV 接続を更新中です。しばらくしてからお試しください。',
    ko: 'WebDAV 연결을 업데이트하는 중입니다. 잠시 후 다시 시도하세요.'
  }],
  ['请先重新连接 WebDAV。', {
    tw: '請先重新連線至 WebDAV。',
    en: 'Reconnect to WebDAV first.',
    de: 'Verbinde dich zuerst erneut mit WebDAV.',
    ja: '先に WebDAV に再接続してください。',
    ko: '먼저 WebDAV에 다시 연결하세요.'
  }],
  ['已有备份正在进行，请稍后重试。', {
    tw: '已有備份正在進行，請稍後重試。',
    en: 'A backup is in progress. Try again later.',
    de: 'Eine Sicherung läuft. Versuche es später erneut.',
    ja: 'バックアップ中です。しばらくしてからお試しください。',
    ko: '백업 중입니다. 잠시 후 다시 시도하세요.'
  }],
  ['底图加载较慢，请检查网络。本机记录仍可使用。', {
    tw: '底圖載入較慢，請檢查網路。本機記錄仍可使用。',
    en: 'Map loading slowly. Check your connection. Local recording still works.',
    de: 'Die Karte lädt langsam. Prüfe die Verbindung. Lokale Aufzeichnung ist weiterhin möglich.',
    ja: '地図の読み込みに時間がかかっています。通信状況を確認してください。端末への記録は可能です。',
    ko: '지도 로딩이 느립니다. 네트워크를 확인하세요. 기기에는 계속 기록할 수 있습니다.'
  }],
  ['此版本未配置华为地图服务。本机记录仍可使用。', {
    tw: '此版本未設定華為地圖服務。仍可在本機記錄。',
    en: 'Huawei Maps is not configured for this build. Local recording still works.',
    de: 'Huawei Maps ist für diese Version nicht eingerichtet. Lokale Aufzeichnung ist weiterhin möglich.',
    ja: 'このビルドでは HUAWEI マップが設定されていません。端末での記録は引き続き利用できます。',
    ko: '이 빌드에는 Huawei 지도가 설정되어 있지 않습니다. 기기에서 계속 기록할 수 있습니다.'
  }],
  ['底图加载失败，请检查网络或地图服务授权后重试。', {
    tw: '底圖載入失敗，請檢查網路或地圖服務授權後再試。',
    en: 'Map failed to load. Check your connection or map service authorization and try again.',
    de: 'Karte konnte nicht geladen werden. Prüfe die Verbindung oder die Berechtigung für den Kartendienst und versuche es erneut.',
    ja: '地図を読み込めませんでした。接続または地図サービスの認証設定を確認して、もう一度お試しください。',
    ko: '지도를 불러오지 못했습니다. 네트워크 연결이나 지도 서비스 인증 설정을 확인한 후 다시 시도하세요.'
  }],
  ['数据库已变化，请重新选择快照。', { tw: '資料庫已變更，請重新選擇快照。', en: 'The database changed. Select the snapshot again.', de: 'Datenbank geändert. Wähle den Schnappschuss erneut aus.',
    ja: 'データベースが変更されました。スナップショットを選び直してください。',
    ko: '데이터베이스가 변경되었습니다. 스냅샷을 다시 선택하세요.'
  }],
  ['地图尚未就绪。', { tw: '地圖尚未就緒。', en: 'The map isn’t ready yet.', de: 'Die Karte ist noch nicht bereit.', ja: '地図の準備中です。', ko: '지도가 아직 준비되지 않았습니다.' }],
  ['底图不可用。', { tw: '底圖不可用。', en: 'Map unavailable.', de: 'Karte nicht verfügbar.', ja: '地図を利用できません。', ko: '지도를 사용할 수 없습니다.' }],
  ['路况暂不可用。', { tw: '路況暫不可用。', en: 'Traffic unavailable.', de: 'Verkehrsdaten nicht verfügbar.', ja: '交通情報を利用できません。', ko: '교통 정보를 사용할 수 없습니다.' }],
  ['无法切换底图外观。', {
    tw: '無法切換底圖外觀。',
    en: 'Couldn’t switch map appearance.',
    de: 'Kartendarstellung konnte nicht geändert werden.',
    ja: '地図の外観を変更できません。',
    ko: '지도 화면 모드를 변경할 수 없습니다.'
  }],
  ['底图样式暂不可用', { tw: '底圖樣式暫不可用', en: 'Map style unavailable', de: 'Kartenstil nicht verfügbar', ja: '地図スタイルを利用できません', ko: '지도 스타일을 사용할 수 없습니다' }],
  ['暂时无法校准定位，请稍后重试。', {
    tw: '暫時無法校準定位，請稍後重試。',
    en: 'Can’t calibrate your location. Try again later.',
    de: 'Standort kann nicht kalibriert werden. Versuche es später erneut.',
    ja: '現在地を補正できません。しばらくしてからお試しください。',
    ko: '위치를 보정할 수 없습니다. 잠시 후 다시 시도하세요.'
  }],
  ['无法定位新增区域，请手动移动地图。', {
    tw: '無法定位新增區域，請手動移動地圖。', en: 'Could not center on the new area. Move the map manually.',
    de: 'Das neue Gebiet konnte nicht zentriert werden. Verschiebe die Karte manuell.',
    ja: '新規探索エリアに移動できません。地図を手動で移動してください。',
    ko: '새로 탐험한 지역을 찾지 못했습니다. 지도를 직접 이동하세요.'
  }],
  ['无法定位差异区域，请手动移动地图。', {
    tw: '無法定位差異區域，請手動移動地圖。',
    en: 'Can’t locate the changes. Pan the map manually.',
    de: 'Änderungen können nicht lokalisiert werden. Verschiebe die Karte manuell.',
    ja: '差分の位置を特定できません。地図を手動で移動してください。',
    ko: '변경 영역을 찾을 수 없습니다. 직접 지도를 이동하세요.'
  }],
  ['请先规划路线。', { tw: '請先規劃路線。', en: 'Plan a route first.', de: 'Plane zuerst eine Route.', ja: '先にルートを作成してください。', ko: '먼저 경로를 계획하세요.' }],
  ['请等待地图停止移动。', {
    tw: '請等待地圖停止移動。',
    en: 'Wait for the map to stop moving.',
    de: 'Warte, bis die Karte stillsteht.',
    ja: '地図が止まるまでお待ちください。',
    ko: '지도가 멈출 때까지 기다리세요.'
  }],
  ['地图视野已变化，请重新绘制。', {
    tw: '地圖範圍已變更，請重新繪製。',
    en: 'The map moved. Draw again.',
    de: 'Die Karte hat sich bewegt. Zeichne erneut.',
    ja: '地図が移動しました。描き直してください。',
    ko: '지도가 이동했습니다. 다시 그리세요.'
  }],
  ['无法显示连线端点。', {
    tw: '無法顯示連線端點。',
    en: 'Couldn’t show the line endpoint.',
    de: 'Endpunkt konnte nicht angezeigt werden.',
    ja: '終点を表示できません。',
    ko: '끝점을 표시할 수 없습니다.'
  }],
  ['请放大地图后再试。', {
    tw: '請放大地圖後再試。',
    en: 'Zoom in and try again.',
    de: 'Zoome heran und versuche es erneut.',
    ja: '地図を拡大して再試行してください。',
    ko: '지도를 확대하고 다시 시도하세요.'
  }],
  ['无法确定探索格的大小。', {
    tw: '無法確定探索格的大小。',
    en: 'Couldn’t determine cell size.',
    de: 'Feldgröße konnte nicht ermittelt werden.',
    ja: 'マスの大きさを確認できません。',
    ko: '탐색 칸의 크기를 확인할 수 없습니다.'
  }],
  ['请切换到移动，放大地图后再擦除。', {
    tw: '請切換到移動，放大地圖後再擦除。',
    en: 'Select Pan and zoom in before erasing.',
    de: 'Wähle „Verschieben“ und zoome vor dem Radieren heran.',
    ja: '「移動」に切り替え、地図を拡大してから消去してください。',
    ko: '‘이동’으로 전환하고 지도를 확대한 후 지우세요.'
  }],
  ['请重新擦除。', { tw: '請重新擦除。', en: 'Try erasing again.', de: 'Radiere erneut.', ja: 'もう一度消去してください。', ko: '다시 지우세요.' }],

  // Recording and route services
  ['请在记录结束后更改定位来源。', {
    tw: '請在記錄結束後更改定位來源。',
    en: 'Stop recording before changing the location source.',
    de: 'Beende die Aufzeichnung, bevor du die Standortquelle änderst.',
    ja: '記録を終了してから測位方法を変更してください。',
    ko: '기록을 종료한 후 위치 확인 방식을 변경하세요.'
  }],
  ['请先在系统设置中开启定位服务。', {
    tw: '請先在系統設定中開啟定位服務。',
    en: 'Turn on location services in system settings.',
    de: 'Aktiviere die Standortdienste in den Systemeinstellungen.',
    ja: 'システム設定で位置情報サービスをオンにしてください。',
    ko: '시스템 설정에서 위치 서비스를 켜세요.'
  }],
  ['请在系统设置中允许精确位置。', {
    tw: '請在系統設定中允許精確位置。',
    en: 'Allow precise location in system settings.',
    de: 'Erlaube den genauen Standort in den Systemeinstellungen.',
    ja: 'システム設定で正確な位置情報を許可してください。',
    ko: '시스템 설정에서 정확한 위치를 허용하세요.'
  }],
  ['正在记录，等待实时位置。', {
    tw: '正在記錄，等待即時位置。',
    en: 'Recording. Waiting for a live location.',
    de: 'Aufzeichnung läuft. Warten auf aktuellen Standort.',
    ja: '記録中です。現在地の取得を待っています。',
    ko: '기록 중입니다. 실시간 위치를 기다리고 있습니다.'
  }],
  ['正在等待有效位置。', {
    tw: '正在等待有效位置。',
    en: 'Waiting for a valid location.',
    de: 'Warten auf gültigen Standort.',
    ja: '有効な位置情報を待っています。',
    ko: '유효한 위치를 기다리고 있습니다.'
  }],
  ['请允许精确位置并开启定位服务。', {
    tw: '請允許精確位置並開啟定位服務。',
    en: 'Allow precise location and turn on location services.',
    de: 'Erlaube den genauen Standort und aktiviere die Standortdienste.',
    ja: '正確な位置情報を許可し、位置情報サービスをオンにしてください。',
    ko: '정확한 위치를 허용하고 위치 서비스를 켜세요.'
  }],
  ['定位服务或授权已关闭。', {
    tw: '定位服務或授權已關閉。',
    en: 'Location services or permissions were turned off.',
    de: 'Standortdienste oder Berechtigungen wurden deaktiviert.',
    ja: '位置情報サービスまたは権限がオフになりました。',
    ko: '위치 서비스 또는 권한이 꺼졌습니다.'
  }],
  ['无法开始持续定位，请检查定位与后台运行权限后重试。', {
    tw: '無法開始持續定位，請檢查定位與背景執行權限後重試。',
    en: 'Can’t start continuous location updates. Check location and background permissions and try again.',
    de: 'Laufende Standortaktualisierung konnte nicht gestartet werden. Prüfe die Berechtigungen für Standort und Hintergrundzugriff und versuche es erneut.',
    ja: '継続的な測位を開始できません。位置情報とバックグラウンド実行の権限を確認し、再試行してください。',
    ko: '위치 업데이트를 시작할 수 없습니다. 위치 및 백그라운드 실행 권한을 확인하고 다시 시도하세요.'
  }],
  ['无法保存本机进度，请检查存储空间。', {
    tw: '無法儲存本機進度，請檢查儲存空間。',
    en: 'Can’t save progress. Check device storage.',
    de: 'Fortschritt kann nicht gespeichert werden. Prüfe den Gerätespeicher.',
    ja: '進捗を保存できません。端末の空き容量を確認してください。',
    ko: '진행 상황을 저장할 수 없습니다. 기기 저장 공간을 확인하세요.'
  }],
  ['后台定位任务已被手动结束。', {
    tw: '背景定位工作已被手動結束。',
    en: 'Background location was stopped manually.',
    de: 'Hintergrundortung wurde manuell beendet.',
    ja: 'バックグラウンド測位が手動で終了されました。',
    ko: '백그라운드 위치 확인을 수동으로 종료했습니다.'
  }],
  ['系统已结束后台任务。', {
    tw: '系統已結束背景工作。',
    en: 'The system ended the background task.',
    de: 'Das System hat die Hintergrundaufgabe beendet.',
    ja: 'システムがバックグラウンドタスクを終了しました。',
    ko: '시스템이 백그라운드 작업을 종료했습니다.'
  }],
  ['Wi-Fi 切换后无法更新定位订阅，请重新开始记录。', {
    tw: 'Wi-Fi 切換後無法更新定位訂閱，請重新開始記錄。',
    en: 'Location updates failed after switching Wi-Fi. Restart recording.',
    de: 'Ortung nach WLAN-Wechsel fehlgeschlagen. Starte die Aufzeichnung neu.',
    ja: 'Wi-Fi の切り替え後に測位できません。記録を開始し直してください。',
    ko: 'Wi-Fi 전환 후 위치를 업데이트할 수 없습니다. 기록을 다시 시작하세요.'
  }],
  ['无法连接地图服务，请检查网络。', {
    tw: '無法連線地圖服務，請檢查網路。',
    en: 'Can’t reach the map service. Check your connection.',
    de: 'Kartendienst nicht erreichbar. Prüfe die Verbindung.',
    ja: '地図サービスに接続できません。通信状況を確認してください。',
    ko: '지도 서비스에 연결할 수 없습니다. 네트워크를 확인하세요.'
  }],
  ['华为路线服务未授权，暂时无法规划路线。', {
    tw: '華為路線服務未授權，暫時無法規劃路線。',
    en: 'Huawei routing access hasn’t been authorized. Route planning is unavailable.',
    de: 'Zugriff auf den Huawei-Routendienst nicht genehmigt. Routenplanung ist nicht verfügbar.',
    ja: 'Huawei のルート検索が許可されていないため、ルートを作成できません。',
    ko: 'Huawei 경로 서비스 권한이 없어 경로를 계획할 수 없습니다.'
  }],
  ['路线服务已达调用限额，请稍后重试。', {
    tw: '路線服務已達呼叫限額，請稍後重試。',
    en: 'Routing request limit reached. Try again later.',
    de: 'Zu viele Routenanfragen. Versuche es später erneut.',
    ja: 'ルート検索の上限に達しました。しばらくしてからお試しください。',
    ko: '경로 요청 한도에 도달했습니다. 잠시 후 다시 시도하세요.'
  }],
  ['两点距离过远，请缩短路线。', {
    tw: '兩點距離過遠，請縮短路線。',
    en: 'Points too far apart. Shorten the route.',
    de: 'Punkte liegen zu weit auseinander. Verkürze die Route.',
    ja: '2 地点が離れすぎています。ルートを短くしてください。',
    ko: '두 지점이 너무 멉니다. 경로를 줄이세요.'
  }],
  ['两个选点落在同一路口，请重新选择。', {
    tw: '兩個選點落在同一路口，請重新選擇。',
    en: 'Both points are at the same intersection. Choose different points.',
    de: 'Beide Punkte liegen an derselben Kreuzung. Wähle andere Punkte.',
    ja: '2 地点が同じ交差点にあります。選び直してください。',
    ko: '두 지점이 같은 교차로에 있습니다. 다시 선택하세요.'
  }],
  ['未找到路线，请调整选点或切换方式。', {
    tw: '找不到路線，請調整選點或切換方式。',
    en: 'No route found. Adjust the points or travel mode.',
    de: 'Keine Route gefunden. Ändere die Punkte oder das Verkehrsmittel.',
    ja: 'ルートが見つかりません。地点または移動手段を変更してください。',
    ko: '경로를 찾을 수 없습니다. 지점이나 이동 수단을 변경하세요.'
  }],
  ['跨城公交的起终点直线距离不能超过 {0}。', {
    tw: '跨城公車的起終點直線距離不能超過 {0}。',
    en: 'Intercity bus endpoints must be within {0} of each other in a straight line.',
    de: 'Bei Überlandbussen dürfen Start und Ziel höchstens {0} Luftlinie auseinanderliegen.',
    ja: '都市間バスの出発地と目的地の直線距離は {0} 以内にしてください。',
    ko: '시외버스 출발지와 목적지 사이의 직선거리는 {0} 이하여야 합니다.'
  }],
  ['公交规划仅支持中国大陆。', {
    tw: '公車規劃僅支援中國大陸。',
    en: 'Bus routes are only available in mainland China.',
    de: 'Busrouten sind nur auf dem chinesischen Festland verfügbar.',
    ja: 'バスのルート検索は中国本土でのみ利用できます。',
    ko: '버스 경로는 중국 본토에서만 지원됩니다.'
  }],
  ['未找到不含地铁的完整公交路线，请调整选点。', {
    tw: '找不到不含捷運的完整公車路線，請調整選點。',
    en: 'No complete bus route without the metro found. Adjust the points.',
    de: 'Keine vollständige Busverbindung ohne U-Bahn gefunden. Passe die Punkte an.',
    ja: '地下鉄を使わずに目的地まで行けるバスルートがありません。地点を変更してください。',
    ko: '지하철 없이 목적지까지 가는 버스 경로가 없습니다. 지점을 변경하세요.'
  }],
  ['地图未返回完整路线，请调整选点。', {
    tw: '地圖未返回完整路線，請調整選點。',
    en: 'Incomplete route returned by the map service. Adjust the points.',
    de: 'Der Kartendienst hat eine unvollständige Route geliefert. Passe die Punkte an.',
    ja: '地図サービスから完全なルートを取得できません。地点を変更してください。',
    ko: '지도에서 전체 경로를 가져오지 못했습니다. 지점을 변경하세요.'
  }],
  ['无法绘制导航进度，请重新开始导航。', {
    tw: '無法繪製導航進度，請重新開始導航。',
    en: 'Can’t draw route progress. Restart navigation.',
    de: 'Routenfortschritt kann nicht angezeigt werden. Starte die Navigation neu.',
    ja: 'ナビの進捗を表示できません。ナビを開始し直してください。',
    ko: '안내 진행 상황을 표시할 수 없습니다. 길 안내를 다시 시작하세요.'
  }],
  ['路线已更改，请重试。', {
    tw: '路線已更改，請重試。',
    en: 'Route changed. Try again.',
    de: 'Route geändert. Versuche es erneut.',
    ja: 'ルートが変更されました。再試行してください。',
    ko: '경로가 변경되었습니다. 다시 시도하세요.'
  }],
  ['设备不支持卫星定位', {
    tw: '裝置不支援衛星定位',
    en: 'Satellite positioning unsupported',
    de: 'Satellitenortung nicht unterstützt',
    ja: '衛星測位に非対応の端末です',
    ko: '위성 위치를 지원하지 않는 기기입니다'
  }],
  ['卫星数据暂不可用', {
    tw: '衛星資料暫不可用',
    en: 'Satellite data unavailable',
    de: 'Satellitendaten nicht verfügbar',
    ja: '衛星データを利用できません',
    ko: '위성 데이터를 사용할 수 없습니다'
  }],

  // Storage and credentials
  ['存档压缩失败。', {
    tw: '存檔壓縮失敗。',
    en: 'Couldn’t compress the archive.',
    de: 'Archiv konnte nicht komprimiert werden.',
    ja: 'アーカイブを圧縮できません。',
    ko: '보관 파일을 압축할 수 없습니다.'
  }],
  ['生成的快照与本机数据不一致。', {
    tw: '產生的快照與本機資料不一致。',
    en: 'The new snapshot doesn’t match local data.',
    de: 'Neuer Schnappschuss stimmt nicht mit den lokalen Daten überein.',
    ja: '作成したスナップショットが端末のデータと一致しません。',
    ko: '생성한 스냅샷이 기기 데이터와 일치하지 않습니다.'
  }],
  ['文件读取不完整。', {
    tw: '檔案讀取不完整。',
    en: 'Couldn’t read the entire file.',
    de: 'Datei konnte nicht vollständig gelesen werden.',
    ja: 'ファイルを最後まで読み込めません。',
    ko: '파일을 끝까지 읽지 못했습니다.'
  }],
  ['文件写入不完整。', {
    tw: '檔案寫入不完整。',
    en: 'Couldn’t write the entire file.',
    de: 'Datei konnte nicht vollständig geschrieben werden.',
    ja: 'ファイルを最後まで書き込めません。',
    ko: '파일을 끝까지 쓰지 못했습니다.'
  }],
  ['本机数据不完整，请检查存储。', {
    tw: '本機資料不完整，請檢查儲存。',
    en: 'Local data is incomplete. Check device storage.',
    de: 'Lokale Daten unvollständig. Prüfe den Gerätespeicher.',
    ja: '端末のデータが不完全です。ストレージを確認してください。',
    ko: '기기 데이터가 불완전합니다. 저장 공간을 확인하세요.'
  }],
  ['数据库已不存在。', {
    tw: '資料庫已不存在。',
    en: 'Database no longer exists.',
    de: 'Datenbank existiert nicht mehr.',
    ja: 'データベースはすでに削除されています。',
    ko: '데이터베이스가 더 이상 존재하지 않습니다.'
  }],
  ['请先结束记录，再管理数据库。', {
    tw: '請先結束記錄，再管理資料庫。',
    en: 'Stop recording before managing databases.',
    de: 'Beende die Aufzeichnung, bevor du Datenbanken verwaltest.',
    ja: '記録を終了してからデータベースを管理してください。',
    ko: '기록을 종료한 후 데이터베이스를 관리하세요.'
  }],
  ['当前数据库已变化，请重新打开。', {
    tw: '目前資料庫已變更，請重新開啟。',
    en: 'Active database changed. Reopen this page.',
    de: 'Aktive Datenbank geändert. Öffne diese Seite erneut.',
    ja: 'データベースが変わりました。開き直してください。',
    ko: '현재 데이터베이스가 변경되었습니다. 다시 여세요.'
  }],
  ['无法删除主数据库或当前数据库。', {
    tw: '無法刪除主資料庫或目前資料庫。',
    en: 'You can’t delete the main or active database.',
    de: 'Die Hauptdatenbank und die aktive Datenbank können nicht gelöscht werden.',
    ja: 'メインまたは使用中のデータベースは削除できません。',
    ko: '기본 데이터베이스 또는 사용 중인 데이터베이스는 삭제할 수 없습니다.'
  }],
  ['请选择其他数据库。', {
    tw: '請選擇其他資料庫。',
    en: 'Choose a different database.',
    de: 'Wähle eine andere Datenbank.',
    ja: '別のデータベースを選んでください。',
    ko: '다른 데이터베이스를 선택하세요.'
  }],
  ['备份正在进行，请稍后再操作。', {
    tw: '備份正在進行，請稍後再操作。',
    en: 'Backup in progress. Try again later.',
    de: 'Sicherung läuft. Versuche es später erneut.',
    ja: 'バックアップ中です。終了後にお試しください。',
    ko: '백업 중입니다. 완료 후 다시 시도하세요.'
  }],
  ['请先连接 WebDAV。', {
    tw: '請先連線至 WebDAV。',
    en: 'Connect to WebDAV first.',
    de: 'Verbinde dich zuerst mit WebDAV.',
    ja: '先に WebDAV に接続してください。',
    ko: '먼저 WebDAV에 연결하세요.'
  }],
  ['WebDAV 连接已变化，请重试。', {
    tw: 'WebDAV 連線已變更，請重試。',
    en: 'WebDAV connection changed. Try again.',
    de: 'WebDAV-Verbindung geändert. Versuche es erneut.',
    ja: 'WebDAV 接続が変わりました。再試行してください。',
    ko: 'WebDAV 연결이 변경되었습니다. 다시 시도하세요.'
  }],
  ['存档写入不完整，已回滚。', {
    tw: '存檔寫入不完整，已取消變更。',
    en: 'Archive write incomplete. Changes rolled back.',
    de: 'Archiv unvollständig geschrieben. Änderungen wurden zurückgenommen.',
    ja: 'アーカイブの書き込みが完了せず、変更を元に戻しました。',
    ko: '보관 파일 쓰기가 완료되지 않아 변경 사항을 되돌렸습니다.'
  }],
  ['探索数据已变化，请重新编辑。', {
    tw: '探索資料已變更，請重新編輯。',
    en: 'Exploration data changed. Edit again.',
    de: 'Erkundungsdaten geändert. Wiederhole die Bearbeitung.',
    ja: '探索データが変わりました。編集し直してください。',
    ko: '탐색 데이터가 변경되었습니다. 다시 편집하세요.'
  }],
  ['绘制前', { tw: '繪製前', en: 'Before drawing', de: 'Vor dem Zeichnen', ja: '描画前', ko: '그리기 전' }],
  ['擦除前', { tw: '擦除前', en: 'Before erasing', de: 'Vor dem Radieren', ja: '消去前', ko: '지우기 전' }],
  ['手动快照', { tw: '手動快照', en: 'Manual snapshot', de: 'Manueller Schnappschuss', ja: '手動スナップショット', ko: '수동 스냅샷' }],
  ['这份快照已删除。', {
    tw: '這份快照已刪除。',
    en: 'This snapshot was deleted.',
    de: 'Dieser Schnappschuss wurde gelöscht.',
    ja: 'このスナップショットは削除されました。',
    ko: '이 스냅샷은 삭제되었습니다.'
  }],
  ['探索数据已变化，请重新打开快照。', {
    tw: '探索資料已變更，請重新開啟快照。',
    en: 'Exploration data changed. Reopen the snapshot.',
    de: 'Erkundungsdaten geändert. Öffne den Schnappschuss erneut.',
    ja: '探索データが変わりました。スナップショットを開き直してください。',
    ko: '탐색 데이터가 변경되었습니다. 스냅샷을 다시 여세요.'
  }],
  ['请先结束记录，再恢复数据。', {
    tw: '請先結束記錄，再還原資料。',
    en: 'Stop recording before restoring data.',
    de: 'Beende die Aufzeichnung, bevor du Daten wiederherstellst.',
    ja: '記録を終了してからデータを復元してください。',
    ko: '기록을 종료한 후 데이터를 복원하세요.'
  }],
  ['探索数据已变化，请重新预览。', {
    tw: '探索資料已變更，請重新預覽。',
    en: 'Exploration data changed. Preview again.',
    de: 'Erkundungsdaten geändert. Öffne die Vorschau erneut.',
    ja: '探索データが変わりました。再度プレビューしてください。',
    ko: '탐색 데이터가 변경되었습니다. 다시 미리 보세요.'
  }],
  ['数据已变化，请重新预览。', {
    tw: '資料已變更，請重新預覽。',
    en: 'Data changed. Preview again.',
    de: 'Daten geändert. Öffne die Vorschau erneut.',
    ja: 'データが変わりました。再度プレビューしてください。',
    ko: '데이터가 변경되었습니다. 다시 미리 보세요.'
  }],
  ['仅支持合并新增区域。', {
    tw: '僅支援合併新增區域。',
    en: 'Only new areas can be merged.',
    de: 'Nur neue Flächen können hinzugefügt werden.',
    ja: '新しいエリアのみ統合できます。',
    ko: '새 영역만 병합할 수 있습니다.'
  }],
  ['导入轨迹前', { tw: '匯入軌跡前', en: 'Before track import', de: 'Vor dem Spurimport', ja: '軌跡の読み込み前', ko: '경로 가져오기 전' }],
  ['合并数据库前', { tw: '合併資料庫前', en: 'Before database merge', de: 'Vor der Datenbankzusammenführung', ja: 'データベース統合前', ko: '데이터베이스 병합 전' }],
  ['恢复前', { tw: '還原前', en: 'Before restore', de: 'Vor der Wiederherstellung', ja: '復元前', ko: '복원 전' }],
  ['WebDAV 凭据已损坏，请重新连接。', {
    tw: 'WebDAV 登入資訊已損壞，請重新連線。',
    en: 'WebDAV credentials are damaged. Reconnect to WebDAV.',
    de: 'WebDAV-Zugangsdaten beschädigt. Verbinde dich erneut mit WebDAV.',
    ja: 'WebDAV の認証情報が破損しています。再接続してください。',
    ko: 'WebDAV 인증 정보가 손상되었습니다. 다시 연결하세요.'
  }],
  ['暂时无法读取 WebDAV 凭据，请解锁设备后重试。', {
    tw: '暫時無法讀取 WebDAV 登入資訊，請解鎖裝置後重試。',
    en: 'Can’t read WebDAV credentials. Unlock your device and try again.',
    de: 'WebDAV-Zugangsdaten nicht lesbar. Entsperre dein Gerät und versuche es erneut.',
    ja: 'WebDAV の認証情報を読み込めません。端末のロックを解除し、再試行してください。',
    ko: 'WebDAV 인증 정보를 읽을 수 없습니다. 기기 잠금을 해제하고 다시 시도하세요.'
  }],
  ['本机找不到 WebDAV 凭据，请重新连接。', {
    tw: '本機找不到 WebDAV 登入資訊，請重新連線。',
    en: 'WebDAV credentials not found on this device. Reconnect to WebDAV.',
    de: 'Keine WebDAV-Zugangsdaten auf diesem Gerät gefunden. Verbinde dich erneut mit WebDAV.',
    ja: '端末に WebDAV の認証情報がありません。再接続してください。',
    ko: '기기에 WebDAV 인증 정보가 없습니다. 다시 연결하세요.'
  }],
  ['WebDAV 凭据不完整，请重新连接。', {
    tw: 'WebDAV 登入資訊不完整，請重新連線。',
    en: 'Incomplete WebDAV credentials. Reconnect to WebDAV.',
    de: 'WebDAV-Zugangsdaten unvollständig. Verbinde dich erneut mit WebDAV.',
    ja: 'WebDAV の認証情報が不完全です。再接続してください。',
    ko: 'WebDAV 인증 정보가 불완전합니다. 다시 연결하세요.'
  }],
  ['无法保存 WebDAV 凭据，请解锁设备后重试。', {
    tw: '無法儲存 WebDAV 登入資訊，請解鎖裝置後重試。',
    en: 'Can’t save WebDAV credentials. Unlock your device and try again.',
    de: 'WebDAV-Zugangsdaten können nicht gespeichert werden. Entsperre dein Gerät und versuche es erneut.',
    ja: 'WebDAV の認証情報を保存できません。端末のロックを解除し、再試行してください。',
    ko: 'WebDAV 인증 정보를 저장할 수 없습니다. 기기 잠금을 해제하고 다시 시도하세요.'
  }],
  ['WebDAV 凭据回读不一致，请重新连接。', {
    tw: 'WebDAV 登入資訊回讀不一致，請重新連線。',
    en: 'Saved credentials don’t match. Reconnect to WebDAV.',
    de: 'Gespeicherte Zugangsdaten stimmen nicht überein. Verbinde dich erneut mit WebDAV.',
    ja: '保存した認証情報が一致しません。再接続してください。',
    ko: '저장한 인증 정보가 일치하지 않습니다. 다시 연결하세요.'
  }],
  ['无法移除系统凭据，请解锁后重试。', {
    tw: '無法移除系統登入資訊，請解鎖後重試。',
    en: 'Can’t remove credentials. Unlock your device and try again.',
    de: 'Zugangsdaten können nicht entfernt werden. Entsperre dein Gerät und versuche es erneut.',
    ja: '認証情報を削除できません。ロックを解除し、再試行してください。',
    ko: '인증 정보를 삭제할 수 없습니다. 잠금을 해제하고 다시 시도하세요.'
  }],

  // Snapshot comparison
  ['快照比对数据不完整。', {
    tw: '快照比對資料不完整。',
    en: 'Incomplete snapshot comparison data.',
    de: 'Vergleichsdaten der Schnappschüsse unvollständig.',
    ja: 'スナップショットの比較データが不完全です。',
    ko: '스냅샷 비교 데이터가 불완전합니다.'
  }],
  ['存档瓦片编号无效。', {
    tw: '存檔瓦片編號無效。',
    en: 'Invalid archive tile ID.',
    de: 'Ungültige ID einer Archivkachel.',
    ja: 'アーカイブのタイル番号が無効です。',
    ko: '보관 파일의 타일 번호가 올바르지 않습니다.'
  }],
  ['瓦片数据无效。', { tw: '瓦片資料無效。', en: 'Invalid map tile data.', de: 'Ungültige Kartenkacheldaten.', ja: 'タイルデータが無効です。', ko: '타일 데이터가 올바르지 않습니다.' }],
  ['快照比对空间不足。', {
    tw: '快照比對空間不足。',
    en: 'Not enough space to compare snapshots.',
    de: 'Zu wenig Speicher zum Vergleichen der Schnappschüsse.',
    ja: 'スナップショットの比較に必要な空き容量が不足しています。',
    ko: '스냅샷을 비교할 저장 공간이 부족합니다.'
  }],
  ['快照比对未完成。', {
    tw: '快照比對未完成。',
    en: 'Snapshot comparison incomplete.',
    de: 'Vergleich der Schnappschüsse unvollständig.',
    ja: 'スナップショットの比較が完了しませんでした。',
    ko: '스냅샷 비교가 완료되지 않았습니다.'
  }],
]);
