// 화면별 입력·결과·레시피 책을 기기 안(localStorage)에 자동 저장하고, 화면별·전체 초기화를 한다.
const KEY = "s2.state.v1";

export function createStore(storage = globalThis.localStorage) {
  let memory = {}; // 저장소를 못 쓰는 환경(사생활 보호 모드 등)에서는 메모리만 쓴다
  const read = () => {
    try {
      const v = JSON.parse(storage.getItem(KEY));
      return v && typeof v === "object" && !Array.isArray(v) ? v : {};
    } catch {
      return memory;
    }
  };
  const write = (all) => {
    memory = all;
    try { storage.setItem(KEY, JSON.stringify(all)); } catch { /* 메모리에만 남음 */ }
  };
  return {
    get: (section) => read()[section] ?? {},
    set: (section, value) => write({ ...read(), [section]: value }),
    patch(section, part) { this.set(section, { ...this.get(section), ...part }); },
    reset(section) { const all = read(); delete all[section]; write(all); },
    resetAll(extraKeys = []) {
      memory = {};
      for (const k of [KEY, ...extraKeys]) try { storage.removeItem(k); } catch { /* 이미 없음 */ }
    },
  };
}
