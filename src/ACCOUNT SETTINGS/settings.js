/** Small dialog with a few fields. submit(values) returns { error } to show a message, or anything else to close. */
export function openForm(root, title, fields, submit) {
  const scrim = Object.assign(document.createElement('div'), { className: 'scrim top' });
  scrim.innerHTML = `<section class="sheet" role="dialog" aria-modal="true" aria-labelledby="cq-set"><h2 id="cq-set">${title}</h2>
    <form class="stack" novalidate>${fields.map(([n, label, type, ac]) => `<label class="field">${label}<input name="${n}" type="${type}" autocomplete="${ac}" required></label>`).join('')}
      <p class="err" role="alert" aria-live="polite"></p><button class="btn" type="submit">Save</button></form>
    <button class="link-btn" type="button" data-cancel>Cancel</button></section>`;
  root.append(scrim);
  scrim.querySelector('input').focus();
  scrim.querySelector('[data-cancel]').onclick = () => scrim.remove();
  scrim.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await submit(Object.fromEntries(new FormData(e.target)));
    if (res?.error) scrim.querySelector('.err').textContent = res.error; else scrim.remove();
  });
}
