# 맨써컴퍼니 홈페이지 목업

현재 공개한 목업 확인 페이지를 GitHub(깃허브)에 저장하고 Vercel(버셀)에 배포하는 파일입니다.

## 포함된 내용

| 위치 | 내용 |
| --- | --- |
| `public/index.html` | 목업을 확인하고 원본을 다운로드하는 페이지 |
| `public/maenswer-home-mockup.png` | 최종 목업 원본, 1024 × 1536 픽셀 |
| `public/robots.txt` | 초안의 검색 수집 제한 설정 |
| `vercel.json` | Vercel 정적 페이지 배포 설정 |
| `docs/` | 기획·디자인·완료 기준과 한글 배포 안내 |
| `design/previous/` | 최종 수정 전 목업 시안 |
| `design/references/` | 기존 로고, 블로그 프로필, 공간 사진 |

## 바로 배포하기

1. ZIP 압축을 풉니다.
2. 안의 파일과 폴더를 깃허브 저장소 최상위에 올립니다. 저장소 첫 화면에 `vercel.json`과 `public` 폴더가 보여야 합니다.
3. 버셀에서 해당 깃허브 저장소를 가져옵니다.
4. 아래 설정을 확인한 뒤 Deploy(배포)를 누릅니다.

| 항목 | 값 |
| --- | --- |
| Framework Preset(프레임워크 종류) | Other(기타) |
| Root Directory(프로젝트 최상위 폴더) | `./` |
| Build Command(빌드 명령) | 빈칸 |
| Install Command(설치 명령) | 빈칸 |
| Output Directory(배포할 폴더) | `public` |
| Environment Variables(환경변수) | 추가할 값 없음 |

이 값은 `vercel.json`에 포함되어 있습니다. 자세한 설명은 [한글 배포 안내](docs/DEPLOY_GUIDE_KO.md)를 확인하세요.

## 로컬에서 확인하기

압축을 푼 뒤 `public/index.html`을 브라우저로 열면 목업을 확인할 수 있습니다.

## 현재 구현 범위

실제로 작동하는 기능은 목업 표시, 이미지 확대 링크, PNG 다운로드와 공식 홈페이지 링크입니다. 목업 PNG 안의 메뉴와 상담 버튼은 디자인에 포함된 이미지입니다. 상담 폼·예약·결제와 각 사업의 상세 페이지는 다음 제작 범위입니다.

초안은 검색 노출을 제한하도록 설정했습니다. 정식 공개 단계에서 검색 설정과 배포 도메인에 맞춘 공유 미리보기 주소를 검수하세요.

## 참고 자료

- 기존 공개 초안: https://maenswer-company-draft-20261221.bluerose1555.chatgpt.site
- 맨써드림스페이스: https://www.maenswer.com/
- 이해원 대표 블로그: https://blog.naver.com/haewonlee_kr
- [깃허브 공식 파일 업로드 안내](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository)
- [버셀 공식 정적 배포 설정 안내](https://vercel.com/docs/builds/configure-a-build)

패키지 작성일: 2026-12-21.
