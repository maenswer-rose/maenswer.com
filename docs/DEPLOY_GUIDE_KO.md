# 깃허브·버셀 배포 안내

## 1. 깃허브에 올리기

1. ZIP 파일을 내려받고 압축을 풉니다.
2. GitHub(깃허브)에서 저장소를 준비합니다. 새 저장소 이름은 `maenswer-company-mockup`처럼 입력하시면 됩니다.
3. 저장소에서 Add file(파일 추가) → Upload files(파일 업로드)를 선택합니다.
4. 압축 안의 `vercel.json`, `README.md`, `public`, `docs`, `design`을 폴더 구조 그대로 올립니다.
5. 변경 설명을 입력하고 화면의 저장 또는 변경 제안 버튼으로 업로드를 마칩니다.

저장소 첫 화면에 `vercel.json`과 `public` 폴더가 함께 보이는지 확인하세요. 이 구조를 기준으로 배포 설정을 넣었습니다.

## 2. 버셀에 연결하기

1. Vercel(버셀)에서 New Project(새 프로젝트)를 선택합니다.
2. 해당 깃허브 저장소를 가져옵니다.
3. Framework Preset(프레임워크 종류)은 Other(기타), Root Directory(프로젝트 최상위 폴더)는 `./`로 확인합니다.
4. Build Command(빌드 명령)와 Install Command(설치 명령)는 빈칸, Output Directory(배포할 폴더)는 `public`으로 확인합니다.
5. Deploy(배포)를 누릅니다.

이 패키지는 `vercel.json`으로 같은 설정을 지정합니다. 추가 환경변수와 패키지 설치가 필요 없는 HTML 페이지입니다.

## 3. 배포 후 확인하기

- 버셀이 표시하는 실제 배포 주소를 엽니다.
- 전체 목업이 나오고 이미지 크게 보기와 PNG 다운로드가 되는지 확인합니다.
- 공개 공유 전에는 로그아웃한 창이나 휴대전화에서도 배포 주소를 열어 접근 상태를 확인합니다.

## 4. 문제가 생겼을 때

| 증상 | 먼저 확인할 항목 |
| --- | --- |
| 첫 화면이 안 보임 | 저장소 최상위의 `vercel.json`, `public/index.html`, 배포 폴더 `public` |
| 이미지가 안 보임 | `public/maenswer-home-mockup.png` 파일명과 위치 |
| 빌드 오류 | 프레임워크 Other(기타), 빌드 명령 빈칸 |
| 로그인 화면이 나옴 | 해당 배포의 접근 보호·공개 설정 |

## 공식 출처

- [깃허브: 파일 업로드](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository)
- [버셀: 저장소 연결](https://vercel.com/docs/git)
- [버셀: 정적 배포와 빌드 생략](https://vercel.com/docs/builds/configure-a-build)
- [버셀: vercel.json 설정](https://vercel.com/docs/project-configuration/vercel-json)
