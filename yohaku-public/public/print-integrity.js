/* Compare detached source blocks with their page fragments before enabling print. */
window.YohakuPrintIntegrity = (() => {
  const normalize = value => String(value || '').replace(/[\s\u00ad\u200b]/gu, '');
  const selector = 'h1,h2,h3,h4,h5,h6,p,li,th,td,pre,math,img';
  function mark(content) {
    const expected = new Map();
    let index = 0;
    for (const node of content.querySelectorAll(selector)) {
      // Check outer blocks once: a paragraph may contain inline mathematics.
      if (node.parentElement?.closest(selector)) continue;
      const value = normalize(node.textContent);
      if (!value && node.tagName !== 'IMG') continue;
      const id = 'print-block-' + (++index);
      node.dataset.printCheck = id;
      expected.set(id, value);
    }
    return expected;
  }
  function check(expected, output) {
    const fragments = new Map();
    for (const node of output.querySelectorAll('[data-print-check]')) {
      const id = node.dataset.printCheck;
      fragments.set(id, (fragments.get(id) || '') + normalize(node.textContent));
    }
    const missing = [];
    for (const [id, value] of expected) {
      if (!fragments.has(id) || !fragments.get(id).includes(value)) missing.push(id);
    }
    for (const node of output.querySelectorAll('[data-print-check]')) {
      const area = node.closest('.pagedjs_area');
      if (area && node.getBoundingClientRect().bottom > area.getBoundingClientRect().bottom + 8) {
        missing.push(node.dataset.printCheck);
      }
    }
    return missing;
  }
  return {mark, check};
})();
