# GitHub·Vercel 운영 안내

## 배포 대상

- GitHub: `maenswer-rose/maenswer.com`, `main` 브랜치.
- Vercel: 기존 `maenswer.com` 프로젝트와 연결된 검토용 배포.
- 실제 제공 파일: `public` 폴더.

## 배포 설정

`vercel.json`의 빌드 명령은 `node scripts/build-blog.mjs`, 배포 폴더는 `public`입니다. 프레임워크는 Other(기타)이며 별도 패키지 설치나 환경변수가 필요하지 않습니다.

## 글을 추가하는 순서

1. `content/blog-posts.json`에 원고를 작성합니다.
2. 저장소 루트에서 `node scripts/build-blog.mjs`를 실행합니다.
3. 변경된 원고·소스·생성 파일을 함께 커밋하고 GitHub에 업로드합니다.
4. Vercel 배포에서 커밋 번호가 일치하는지 확인합니다.
5. 실제 주소에서 글 목록·카테고리·검색·목차·문의 링크를 확인합니다.

현재는 검토용 초안입니다. 검색 수집 제한을 해제하거나 공식 도메인을 연결할 때는 원고와 운영 정보를 먼저 확정합니다.

## 오류가 나면

새 프로젝트를 만들기 전에 저장소·브랜치·배포 커밋·최상위 폴더·빌드 명령·배포 폴더와 첫 실제 빌드 오류를 확인합니다. 기존 Vercel 접근 보호 설정은 유지합니다.

## 공식 문서

- https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository
- https://vercel.com/docs/git
- https://vercel.com/docs/project-configuration/vercel-json
