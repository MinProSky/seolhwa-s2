// 게임 목록. 새 게임은 games/<id>/data.js를 만들고 여기에 한 줄 더한다.
export const games = [{ id: "realfarm", name: "레알팜", load: () => import("./realfarm/data.js") }];
