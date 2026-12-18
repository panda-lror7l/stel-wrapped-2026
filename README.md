# 2026 STELLIVE WRAPPED

2026년 스텔라이브 15명의 방송과 노래를 숫자로 접어 본 연말 결산 페이지입니다.
스포티파이 Wrapped처럼 한 장씩 넘겨 보는 스토리 화면과 한눈에 보는 전체 요약을 함께 담았어요.

https://panda-lror7l.github.io/stel-wrapped-2026/

> 비공식 팬 제작 페이지입니다. 스텔라이브와 치지직은 이 페이지와 관계없습니다.

## 보는 법

- 오른쪽 위 **전체 요약**을 누르면 모든 슬라이드를 한 페이지에서 볼 수 있어요.
- 슬라이드는 옆으로 밀거나, 좌우 화살표·키보드 방향키·위쪽 진행 막대·아래쪽 점으로 넘길 수 있어요.
- **멤버별 미니 결산**에서 멤버를 고르면 그 멤버 대표색으로 배경 테마와 카드가 바뀝니다.
- 마지막 장에서 **공유하기 · 링크 복사 · 이미지 저장**을 할 수 있어요. `?m=멤버ID` 주소로 들어가면 그 멤버가 골라진 상태로 열립니다.
- `prefers-reduced-motion` 설정을 켜 두면 전환·숫자 애니메이션을 줄여서 보여 줍니다.

## 숫자에 대해

- **방송 기록** — [스텔 방송 기록](https://github.com/panda-lror7l/stel-monthly-live)의 `data/broadcasts.json`에서 2026년 1월 1일부터 12월 18일까지 방송 시작 시각이 들어오는 방송을 합산했어요.
  - 치지직에 공개 다시보기가 남아 있는 방송만 포함되고, 삭제된 방송은 빠집니다.
  - 방송 시작 시각은 다시보기 공개 시각에서 영상 길이를 뺀 값이라 실제로 방송을 켠 시각과 몇 분 차이가 날 수 있어요.
  - 자정을 넘긴 방송은 시작한 날짜에 넣었어요.
  - 12월은 18일까지 집계했기 때문에 다른 달과 길이를 그대로 비교하기는 어려워요.
- **노래·커버** — [스텔 노래찾기](https://github.com/panda-lror7l/stel-song-finder)의 `data/songs.json`에서 유튜브 업로드일이 2026년인 영상을 셌어요. 팬 채널에 올라온 클립도 포함하며, 공개된 유튜브 영상을 기준으로 분류한 숫자라 실제 방송에서 부른 곡 수와는 다를 수 있어요.
- **오리지널 발매·멤버 정보·오시마크** — [스텔 노트](https://github.com/panda-lror7l/stelnote)의 `assets/js/data.js`를 기준으로 했어요.
- **멤버 사진** — 스텔 노트에서 쓰는 멤버별 이미지 파일을 그대로 가져왔습니다.

## 자료 갱신

`scripts/build_data.py`가 위 세 저장소의 자료를 모아 `assets/js/data.js`를 다시 씁니다.
같은 부모 폴더에 `stelnote`, `stel-monthly-live`, `stel-song-finder`가 있으면 그 파일을 읽고, 없으면 GitHub의 `main` 브랜치에서 받아 옵니다.

```bash
python3 scripts/build_data.py
```

## 파일

- `index.html` — 스토리 7장과 전체 요약 화면의 뼈대
- `assets/css/style.css` — 테마·레이아웃·애니메이션
- `assets/js/app.js` — 슬라이드 전환, 멤버 테마, 공유·이미지 저장
- `assets/js/data.js` — 미리 계산해 둔 2026 결산 숫자
- `assets/img/members/` — 멤버 이미지, `og.png`·`favicon.svg` — 미리보기와 아이콘
