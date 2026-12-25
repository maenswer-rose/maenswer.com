# 맨써 Notion 검색 설정 보완

노션과 Oopy를 유지하는 검색 설정 보완용 독립 프로젝트입니다. 공식 www DNS는 변경하지 않았습니다.

현재 단계는 `/api/origin`에서 Oopy 원본을 TLS 인증서 검증을 유지한 채 불러오는 연결 시험입니다. 성공 뒤 HTML 및 검색 안내 파일을 구현하고 주요 페이지와 실제 진단을 검증합니다.

배포 설정: Root Directory `apps/notion-seo-proxy`, branch `codex/notion-seo-20261226`, Node 24.x, 기존 무료 프로젝트 범위. 다른 사이트의 배포나 도메인에는 적용하지 않습니다.
