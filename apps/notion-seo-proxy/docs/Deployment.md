# 배포와 복구 기록

## 검증한 시험 배포

- 프로젝트: maenswer-notion-seo (`prj_PhuMG4fEhZ9C1sGXysmrtvwzdOkA`)
- URL: https://project-ajv5d.vercel.app
- Git 브랜치: codex/notion-seo-20261226
- 코드 위치: apps/notion-seo-proxy
- schemaWorks 시험 진단: 2026-12-26 04:56:58 KST, 100/100, 20개 항목 통과
- 진단: https://schemaworks.thevuemedia.com/audits/d2e22475-1086-4e40-a3a5-bf6bbac514e0
- 공개 결과: https://schemaworks.thevuemedia.com/share/6dfcc60a-9fd6-495c-b440-1dfd5bb58705
- 주요 6페이지의 원본 HTML, 이미지 237개, GA4, 메뉴 이동, 모바일 390px, 문의 링크 검수.

## 공식 주소 적용 대상

가비아 DNS 관리에서 www 한 항목만 수정한다. 네임서버는 바꾸지 않는다.

| 타입 | 호스트 | 기존 값 | 적용 값 | TTL |
|---|---|---|---|---|
| CNAME | www | notion2.oopy.io. | 3d266074c178152a.vercel-dns-017.com. | 600 |

Vercel 관리 화면에서 www.maenswer.com에 제시한 CNAME 값이다. Oopy 플랜과 노션 원본 연결을 유지한다. 새 플랜이나 유료 부가 서비스를 구매하지 않았다.

변경 범위 밖의 기존 레코드:

| 타입 | 호스트 | 값 | TTL |
|---|---|---|---|
| CNAME | @ | notion2.oopy.io. | 600 |
| A | @ | 167.99.28.202 | 600 |

## 복구

문제가 있으면 CNAME www를 `notion2.oopy.io.`로 되돌린다. TTL은 600을 유지한다. 노션 자료·우피 설정은 삭제하거나 해제하지 않는다.

## 운영

- 콘텐츠 수정은 기존 노션에서 진행한다. 우피 캐시 반영과 프록시의 짧은 CDN 캐시 반영 이후 표시된다.
- 원본 요청은 www의 Host와 TLS SNI를 유지하며 notion2.oopy.io를 통해 접속한다. 인증서 검증을 해제하지 않는다.
- 기존 비공개 경로 규칙을 AI 검색로봇 그룹에도 동일하게 적용한다.
- 시험 주소에는 noindex를 적용하고 공식 www에는 적용하지 않는다.
- 실제 www 연결과 TLS 정상화, 공식 주소의 재진단은 DNS 적용 뒤 확인한다.
