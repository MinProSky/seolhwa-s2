const count = n => Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
const quantities = obj => Object.entries(obj ?? {})
  .map(([name, n]) => [name, count(n)]).filter(([, n]) => n > 0);

// 하위 재료부터 기록한다. 현재 경로에 있는 품목을 다시 만날 때만 순환이다.
function traversal(roots, inputs) {
  const done = new Set();
  const path = [];
  const active = new Set();
  let cycle = null;

  function visit(name) {
    if (cycle || done.has(name)) return;
    if (active.has(name)) {
      cycle = [...path.slice(path.indexOf(name)), name];
      return;
    }
    path.push(name);
    active.add(name);
    for (const [child] of inputs(name)) visit(child);
    active.delete(name);
    path.pop();
    done.add(name);
  }

  for (const name of roots) visit(name);
  return { order: [...done], cycle };
}

export function expand(recipes, targets, stock = {}, buy = []) {
  const purchased = new Set(buy);
  const recipe = name => !purchased.has(name) && Object.hasOwn(recipes, name) && recipes[name];
  const demand = new Map(quantities(targets));
  const { order, cycle } = traversal(demand.keys(), name => quantities(recipe(name)?.inputs));
  if (cycle) return { runs: {}, need: {}, fromStock: {}, toGet: {}, leftover: {}, cycle };

  // 사용자 품목명은 __proto__ 등 객체 속성과 겹칠 수 있다.
  const runs = new Map(), used = new Map(), missing = new Map(), extra = new Map();
  for (const name of order.reverse()) {
    const need = demand.get(name);
    if (!need) continue;
    const take = Math.min(need, count(stock[name]));
    if (take) used.set(name, take);
    const short = need - take;
    if (!short) continue;
    const r = recipe(name);
    const makes = r ? count(r.makes ?? 1) : 0;
    if (!makes) {
      missing.set(name, short);
      continue;
    }
    const times = Math.ceil(short / makes);
    runs.set(name, times);
    const surplus = times * makes - short;
    if (surplus) extra.set(name, surplus);
    for (const [child, qty] of quantities(r.inputs)) {
      demand.set(child, (demand.get(child) ?? 0) + times * qty);
    }
  }
  return {
    runs: Object.fromEntries(runs), need: Object.fromEntries(demand),
    fromStock: Object.fromEntries(used), toGet: Object.fromEntries(missing),
    leftover: Object.fromEntries(extra), cycle,
  };
}

export function schedule(recipes, runs, machines = {}, start = new Date()) {
  const jobs = new Map(quantities(runs).filter(([name]) => Object.hasOwn(recipes, name)));
  const inputs = name => quantities(recipes[name].inputs).filter(([child]) => jobs.has(child));
  const { order, cycle } = traversal(jobs.keys(), inputs);
  if (cycle) throw new Error(cycle.join(" → "));
  const items = new Map();
  let finish = start.getTime();
  for (const name of order) {
    const r = recipes[name];
    let ready = start.getTime();
    for (const [child] of inputs(name)) ready = Math.max(ready, items.get(child).end.getTime());
    // shortcut: 같은 시설의 다른 품목 때문에 기계를 기다리는 시간은 제외한다.
    const capacity = count(machines[r.facility]) || 1;
    const minutes = Math.ceil(jobs.get(name) / capacity) * count(r.minutes);
    const end = new Date(ready + minutes * 60000);
    items.set(name, { start: new Date(ready), end, minutes });
    finish = Math.max(finish, end.getTime());
  }
  return { items: Object.fromEntries(items), end: new Date(finish), minutes: (finish - start.getTime()) / 60000 };
}

export function craftProfit({ outQty, price, inputCost = 0, labor = 0, minutes }) {
  const revenue = outQty * price;
  const cost = inputCost + labor;
  const net = revenue - cost;
  return { revenue, cost, net, perHour: minutes > 0 ? net / minutes * 60 : null,
    margin: revenue > 0 ? net / revenue : null };
}

export function pumasiExtra(skill, making) {
  return Math.min(Math.ceil(count(skill) / 100), count(making));
}
