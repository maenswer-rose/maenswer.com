# 완료 조건

- [x] 독립 시험 배포 생성: https://project-ajv5d.vercel.app
- [x] Oopy 원본을 정식 TLS 검증으로 읽을 수 있음
- [x] www DNS 대신 notion2.oopy.io를 원본 접속 대상으로 사용
- [x] 실제 robots.txt / llms.txt / sitemap.xml 응답과 콘텐츠 유형 검증
- [x] 실제 공개 페이지 last_edited_time 사용, 기존 Sitemap과 검증한 주요 6개 페이지만 포함
- [x] 6개 페이지 원본 HTML lang=ko, 이미지 237개 누락 0개, GA4 식별자 유지
- [ ] 6개 주요 페이지, 메뉴, 사진, GA4, 모바일 검수
- [ ] 실제 schemaWorks 재진단
- [ ] 제공업체 도메인·TLS 유지 조건 확인
- [ ] DNS 변경 대상·기존 값·되돌리기 절차를 제시한 뒤 적용 결정

검증: Node 내장 테스트 7개 통과. 원본 TLS 인증서 검증은 해제하지 않는다. Oopy 공식 Cloudflare 안내에는 등록 완료 후 프록시 사용 및 Full TLS 설정이 안내되어 있다: https://www.oopy.io/ko/guides/domain-registration/custom/cloudflare . 본 프로젝트의 DNS 전환 이후 운영 검증은 별도 단계이다.

현재 www CNAME: notion2.oopy.io. DNS 제공업체: 가비아. 메일·다른 도메인 레코드는 변경 범위에 포함하지 않는다.
