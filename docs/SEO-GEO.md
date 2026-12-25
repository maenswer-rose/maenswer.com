# 검색 정보 보완 기록

대상은 https://maenswercom.vercel.app 이며 기존 maenswer.com의 운영·주소를 바꾸지 않습니다. 2026년 12월 25일 제공된 schemaWorks 74점 보고서의 8개 항목을 기준으로 보완합니다. 외부 도구의 재진단 점수나 검색 노출·순위를 확인 전에 확정하지 않습니다.

| 보고서 항목 | 구현 |
| --- | --- |
| 일부 페이지 JSON-LD 없음 | 홈페이지·목록·발행 글에 Organization, WebSite, WebPage를 공통 제공. 기존 BlogPosting·BreadcrumbList 유지 |
| 일부 페이지 canonical 없음 | 페이지별 실제 대표 주소를 HTML head에 하나씩 제공 |
| Open Graph 일부 누락 | 제목·설명·실제 이미지·페이지 주소·유형·한국어 로케일 제공 |
| AI 크롤러 명시적 허용 없음 | robots.txt에 관련 User-agent별 공개 페이지 허용과 관리자·API 제외를 명시 |
| llms.txt 없음 | 확인된 사업 정보·담당자·주요 링크·자료 이용 기준을 정리한 UTF-8 안내 파일 제공 |
| Analytics 없음 | 실제 Vercel Web Analytics를 프로젝트에서 활성화하고 공식 스크립트 연결. GA4는 사용자에게 측정 ID가 없는 상태이므로 가짜 ID를 추가하지 않음 |
| Twitter Card 일부 누락 | 공유 카드·제목·설명·이미지를 공통 제공 |
| 내부 페이지 BreadcrumbList 일부 누락 | 블로그 목록에도 실제 화면의 홈·블로그 경로와 일치하는 데이터 추가 |

홈페이지 검색 수집 제한은 공개 사이트의 검색 개선 요청에 따라 해제합니다. 관리자와 비공개 글은 계속 접근을 제한합니다. 사이트맵·RSS·목록은 발행된 자료만 사용하고 사이트맵에는 홈페이지도 포함합니다.

## 분석 계정

Vercel Analytics는 실제 방문 분석용으로 연결합니다. 제공된 schemaWorks 보고서가 GA4·UA·GTM만 찾는다고 설명하므로, Vercel 분석을 설치했더라도 해당 진단 항목에서 인정되는지는 재진단으로 확인해야 합니다.

실제 소유한 GA4 속성을 만들고 데이터 스트림의 측정 ID를 확인하면 `CMS_GA4_ID` 운영 환경변수에 추가한 뒤 배포합니다. `G-`로 시작하는 임의 값을 넣지 않습니다. 구글 계정 로그인과 새 서비스의 약관 동의는 사용자가 직접 진행합니다.

## 검증

`npm test`는 모든 발행 원고와 홈페이지·목록의 canonical, 고유한 설명, 공유 태그, JSON-LD 파싱과 유형, BreadcrumbList, H1, HTTPS, 실제 분석 스크립트, 크롤러 안내를 검사합니다.

2026-12-25 한국시간 17:59 운영 배포 `1da8054b44f907a026d0843f2c917854e4e31416`을 확인했습니다. 사이트맵의 34개 실제 URL(홈·목록·발행 글 32개) 모두 HTTP 200과 검색 정보 검사에 통과했습니다. 공유 이미지 32개 모두 정상 이미지 응답을 확인했고 robots.txt, llms.txt, Vercel 분석 스크립트도 HTTP 200입니다. 외부 schemaWorks 재진단 점수와 실제 방문 통계의 수집 결과는 아직 확인하지 않았습니다.

## 근거

- Google Organization 데이터: https://developers.google.com/search/docs/appearance/structured-data/organization
- Google 대표 주소 가이드: https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- Vercel Analytics 공식 설치 안내: https://vercel.com/docs/analytics/quickstart
- llms.txt 제안: https://llmstxt.org/
- Google Analytics 사전 설정: https://developers.google.com/analytics/devguides/collection/ga4

llms.txt와 별도 AI 크롤러 그룹은 사이트의 정보를 안내하는 보완입니다. 특정 AI의 인용·추천이나 검색 순위를 보장하지 않습니다. Google은 Organization을 반드시 모든 페이지에 넣으라고 요구하지 않으므로 공통 제공은 이 사이트의 일관성·진단 개선을 위한 구현 선택입니다.
