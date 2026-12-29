(() => {
  'use strict';
  const { chapters, questions } = window.BANK;
  const byId = new Map(questions.map(q => [q.id, q]));
  const types = ['选择题', '判断题', '简答题', '计算题', '综合题'];
  // 小节沿用讲义目录。按题目所考内容归入相应小节，跨节题可以从两个小节找到。
  const units = [
    [[1,4,14,16,21,22,31,42],[12,15,23,27,36,37],[7,21,43],[1,5,6,9,11,13,18,24,28,38],[3,17,30,45],[20,25,34,36,41,44],[2,5,6,8,10,19,26,29,32,33,35,39,40]],
    [[24,27],[15,24,28],[5,6,7,10,16,17,18,23,25],[7,18,25,26,27],[1,2,9,11,12,13,20,21],[10,15,23,26,28],[3,4,8,14,19,22]],
    [[6,12,15,23],[13,16,28,30,35,36,40],[1,7,9,13,14,16,17,19,24,25,28,29,30,31,37],[2,8,15,18,26,31,32,33,34,35,36,37],[4,11,20,38,39,40,41],[3,10,21,38,39,40,41,42],[5,12,22,23,27]],
    [[17,28],[9,19,33,34,37],[7,8,15,18,24,29,31,33,37,38,39],[1,2,3,4,5,6,10,14,16,20,21,22,23,26,34,35,36],[13,17,25,27,32,40,41],[11,12,30,39]],
    [[1,2],[1],[2],[3],[4]],
    [[1,4,6,7,10,11,17,22,27,29,37,41,42,46],[1,2,3,11,13,14,16,18,21,22,30,34,47,50,54],[5,8,9,19,20,23,24,28,36,37,38,39,43,44,45,48,49,51],[12,15,25,26,31,32,33,35,40,52,53,55,56,57]]
  ];
  for (const chapter of chapters) {
    chapter.units = Array.from(chapter.knowledge.matchAll(/<h3>(.*?)<\/h3>/g), ([, name], i) =>
      ({ name, numbers: units[chapter.id - 1][i] }));
  }

  const marked = (marks, id) => ['wrong', 'unsure'].includes(marks[id]?.value);
  function pool({ mode, chapter, unit, type, mark }, marks) {
    switch (mode) {
      case 'chapter':
        return questions.filter(q => q.chapter === chapter &&
          (!unit || chapters[chapter - 1].units[unit - 1].numbers.includes(q.number)));
      case 'type': return questions.filter(q => q.type === type);
      case 'review': return questions.filter(q => marked(marks, q.id) && (!mark || marks[q.id].value === mark));
      case 'random': return questions;
      default: return [];
    }
  }
  function shuffle(ids, forceChange = true) {
    const a = ids.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    if (forceChange && a.length > 1 && a.every((id, i) => ids[i] === id)) a.push(a.shift());
    return a;
  }
  function ordered(ids) {
    const wanted = new Set(ids);
    return questions.filter(q => wanted.has(q.id)).map(q => q.id);
  }
  function draw(options, marks, previous) {
    const ids = pool(options, marks).map(q => q.id);
    const size = Number(options.count || ids.length);
    if (!Number.isInteger(size) || size < 1 || size > ids.length) throw new Error('请填写范围内的整数题数');
    let selected = ids;
    if (size < ids.length) {
      selected = shuffle(ids, false).slice(0, size);
      if (previous && selected.every(id => previous.includes(id))) {
        selected[0] = ids.find(id => !previous.includes(id));
      }
    }
    return options.mixed ? shuffle(selected) : ordered(selected);
  }
  function round(ids, title, options) {
    const now = Date.now();
    return { id: crypto.randomUUID(), ids, title, options: { ...options }, answers: {},
             createdAt: now, updatedAt: now, submittedAt: null };
  }
  const answered = (r, id) => Boolean(r.answers[id]?.trim());
  function result(r, id) {
    if (!answered(r, id)) return '未作答';
    if (!r.submittedAt) return '已作答';
    const { correct } = byId.get(id);
    return !correct ? '自评' : correct === r.answers[id] ? '正确' : '错误';
  }
  function submit(r, marks) {
    if (r.submittedAt) return { round: r, marks };
    const now = Date.now();
    const finished = { ...r, submittedAt: now, updatedAt: now };
    const nextMarks = { ...marks };
    for (const id of r.ids) {
      if (result(finished, id) === '错误') nextMarks[id] = { value: 'wrong', updatedAt: now };
    }
    return { round: finished, marks: nextMarks };
  }
  window.Practice = { byId, types, marked, pool, shuffle, ordered, draw, round, answered, result, submit };
})();
