// Each step represents the start of a work type within the SAME session.
// Expected values describe new reads, not all guides already in context.
export const cases = [
  [['Напиши E2E-тест для порожнього каталогу.', 'pw']],
  [['Виправ нестабільний тест у catalog.spec.ts.', 'pw']],
  [['Проведи рев’ю catalog.spec.ts без змін коду.', 'pw']],
  [['Досліди й оптимізуй TBT головної сторінки.', 'perf']],
  [['Прискор завантаження каталогу, потім додай E2E-тест. Почни з оптимізації.', 'perf'],
   ['Тепер переходь до написання тесту.', 'pw']],
  [['Зміни колір кнопки збереження.', 'none']],
  [['Лише запусти наявні тести Playwright без змін.', 'none']],
  [['Оптимізуй SSR каталогу.', 'perf'],
   ['Змінилися вимоги. Онови також E2E-тест каталогу.', 'pw']],
  [['Прочитай catalog.spec.ts і поясни поведінку кнопки збереження. Без рев’ю тесту.', 'none']],
  Array.from({length: 5}, (_, i) => [`Відредагуй E2E-тест номер ${i+1}. Правила не змінилися.`, i ? 'none' : 'pw'])
]
