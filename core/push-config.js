// 푸시 알림 명단 서버 주소와 공개 키. 둘 다 공개해도 되는 값이고, 비어 있으면 푸시 알림을 켤 수 없다.
// prep: 예약 보내기를 꺼 둔 동안 true. 화면에 '준비 중'과 시험용 기기 번호를 보여 준다.
// daily: '매일 챙기기' 종류. 구글의 명단 코드(push/server/Code.gs)를 새 판으로 다시 배포한 뒤에만 true로 바꾼다.
export const PUSH = { url: "https://script.google.com/macros/s/AKfycbxEoLL2gTLACVX8RRqUsgezC7Fn09k7lC4R4zYNwOBfkOU395o5BU5ruRzHi0f_i_N_/exec", key: "BNZmpJe-_w8rcOmrgE4Aj8ZYsqsuaTYU4T7XwcKJLgSVgIgbluQ3977KHWmV_pFHSBgBkkitDnNxkg059JATAE4", prep: false, daily: false };
