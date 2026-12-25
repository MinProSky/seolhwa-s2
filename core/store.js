// 화면별 입력·결과·레시피 책을 기기 안(localStorage)에 자동 저장하고, 화면별·전체 초기화를 한다.
const KEY = "s2.state.v1";

const defaultStorage = () => { try { return globalThis.localStorage; } catch { return null; } };
export function createStore(storage = defaultStorage()) {
  let memory = {}; // 저장소를 못 쓰는 환경(사생활 보호 모드 등)에서는 메모리만 쓴다
  let failed = false; // 한 번이라도 쓰기에 실패하면 메모리 쪽이 최신이다
  const read = () => {
    if (failed) return structuredClone(memory);
    try {
      const v = JSON.parse(storage.getItem(KEY));
      return v && typeof v === "object" && !Array.isArray(v) ? v : {};
    } catch {
      return memory;
    }
  };
  const write = (all) => {
    memory = all;
    try { storage.setItem(KEY, JSON.stringify(all)); failed = false; } catch { failed = true; }
    return !failed;
  };
  return {
    get: (section) => read()[section] ?? {},
    set: (section, value) => write({ ...read(), [section]: value }),
    patch(section, part) { this.set(section, { ...this.get(section), ...part }); },
    reset(section) { const all = read(); delete all[section]; write(all); },
    get all() { return read(); },
    // 모든 화면의 값과 다른 저장 칸(extra: 이름→글자)을 한꺼번에 바꾼다. 하나라도 실패하면 바꾼 칸을 되돌리고 false, 되돌리기까지 실패하면 null
    swap(all, extra = {}) {
      const old = [];
      try {
        for (const [k, v] of [...Object.entries(extra), [KEY, JSON.stringify(all)]]) { const was = storage.getItem(k); storage.setItem(k, v); old.push([k, was]); }
      } catch {
        try { for (const [k, was] of old) was == null ? storage.removeItem(k) : storage.setItem(k, was); return false; } catch { return null; }
      }
      memory = all; failed = false;
      return true;
    },
    get saved() { return !failed; }, // false면 이 기기에 저장되지 않고 이번 창에만 남는다
    resetAll(extraKeys = []) {
      memory = {}; let ok = true;
      for (const k of [KEY, ...extraKeys]) try { storage.removeItem(k); } catch { ok = false; }
      failed = !ok;
      return ok;
    },
  };
}
