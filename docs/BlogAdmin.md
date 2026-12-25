# 블로그 글 관리

관리자 주소는 https://maenswercom.vercel.app/admin/ 입니다. 최초 비밀번호 설정 링크는 별도 비공개 안내로 전달하며 저장소에 넣지 않습니다.

1. 첫 접속 링크에서 12자 이상의 비밀번호를 정합니다.
2. 관리 화면에서 글을 선택하거나 게시글의 ‘이 글 바로 수정’을 누릅니다.
3. 제목, 본문, 표, 사진, 썸네일, 사진 설명과 출처를 고칩니다.
4. ‘수정 저장’을 누릅니다. 게시 중인 글은 새 배포를 기다리지 않고 반영됩니다.

매일 연재되는 대표스토리와 사업가의 태도는 사전 승인 없이 먼저 발행됩니다. 재실행은 동일한 글 주소를 건너뛰므로 대표가 수정한 글을 덮어쓰지 않습니다. 새 글을 직접 작성할 때는 초안 저장과 공개 발행도 사용할 수 있습니다.

이미지는 JPG·PNG·WebP를 선택할 수 있습니다. 브라우저와 서버에서 크기를 조정하여 WebP로 저장하며 사진 설명을 함께 입력합니다. 새로 등록한 사진은 글에 연결하기 전까지 로그인한 관리자만 볼 수 있습니다.

수정 후 저장하지 않은 글은 화면에 남아 있습니다. 다른 화면으로 이동하기 전 저장하고, 동시에 다른 창에서 수정했다는 안내가 나오면 최신 글을 다시 불러옵니다.

## 구현과 운영

- 기존 정적 페이지의 템플릿을 공유하는 Node.js 함수가 현재 발행 자료를 읽습니다. 블로그·홈 목록·검색 데이터·RSS·사이트맵은 같은 발행 자료를 사용합니다.
- 배포 빌드에서는 기존 블로그 HTML·목록 데이터·RSS·사이트맵 정적 파일을 제외합니다. Vercel의 파일 우선 처리로 예전 목록이 보이지 않도록 실제 저장 자료를 읽는 함수로 연결합니다. Git 검토용 로컬 빌드는 기존 생성 파일을 유지합니다.
- 원본 41편은 `content/blog-posts.json`에 유지합니다. 운영 중의 새 글과 수정 내용은 비공개 Vercel Blob `cms/posts.json`에 저장하며 코드 재배포가 이 데이터를 지우지 않습니다.
- 관리자 비밀번호는 솔트가 있는 scrypt 검증값으로, 세션은 iron-session의 보안 쿠키로 관리합니다. 쓰기 요청은 같은 출처와 세션의 CSRF 값을 확인합니다.
- 자동 연재 연결 키는 새 대표스토리·사업가의 태도 두 편을 발행하는 API에만 사용합니다. 일반 글 수정·관리자 로그인·비밀번호 변경에는 사용할 수 없습니다.
- `CMS_SESSION_SECRET`, `CMS_SETUP_TOKEN_HASH`, `CMS_AUTOMATION_TOKEN_HASH`, `CMS_ORIGIN`은 운영 환경에만 설정합니다. `BLOB_READ_WRITE_TOKEN`은 저장소 연결로 제공됩니다. 실제 키는 Git에 넣지 않습니다.
- API와 저장 동작의 검증은 `npm test`, 기존 이미지·페이지 생성 검증은 `npm run build`로 실행합니다.

## 공식 구현 참고

- Vercel Blob JavaScript SDK: https://vercel.com/docs/vercel-blob/using-blob-sdk
- Vercel private storage: https://vercel.com/docs/vercel-blob/private-storage
- iron-session: https://github.com/vvo/iron-session
