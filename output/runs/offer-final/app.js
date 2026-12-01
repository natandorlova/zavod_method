'use strict';

const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const screens = all('main > .screen');
const diagnosisForm = one('#diagnostic-form');
const authorVersion = one('#author-version');
const reviewDialog = one('#review-dialog');
const newAnswers = () => practiceData.dialogs.map(() => ({ hadError: false, readReview: false }));
let answers = newAnswers();
let stage = 0;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, handler, secondary = false) {
  const control = element('button', text, secondary ? 'button secondary' : 'button primary');
  control.type = 'button';
  control.addEventListener('click', handler);
  return control;
}

function focusAt(node) {
  node.focus({ preventScroll: true });
  node.scrollIntoView({ block: 'start' });
}

function go(id) {
  for (const screen of screens) {
    screen.hidden = screen.id !== id && !(id === 'diagnosis' && screen.id === 'case');
  }
  one('#story-next').hidden = id === 'diagnosis';
  if (id === 'practice') {
    stage = 0;
    answers = newAnswers();
    renderPractice();
  }
  if (id === 'results') renderResults();
  one('#theory-results').hidden = !answers.at(-1).readReview;
  focusAt(one(id === 'diagnosis' ? '#diagnosis-instruction' : '#' + id + '-title'));
}

for (const control of all('[data-go]')) {
  control.addEventListener('click', () => go(control.dataset.go));
}

diagnosisForm.addEventListener('submit', event => {
  event.preventDefault();
  authorVersion.hidden = false;
  focusAt(one('#author-table'));
});
for (const field of all('textarea', diagnosisForm)) {
  field.addEventListener('input', () => {
    field.setCustomValidity(field.value && !field.value.trim() ? 'Введите ответ.' : '');
  });
}

function choiceField(scene, group) {
  const name = ['move', 'reason'][group];
  const labelText = [scene.label, 'Выберите обоснование'][group];
  const field = element('fieldset', '', 'choice-group');
  field.append(element('legend', labelText));
  const feedback = element('p', '', 'feedback');
  feedback.id = name + '-feedback';
  feedback.tabIndex = -1;
  feedback.setAttribute('role', 'status');
  feedback.hidden = true;
  for (const [index, option] of scene.picks.slice(group * 2, group * 2 + 2).entries()) {
    const label = element('label', '', 'choice');
    const input = element('input');
    input.type = 'radio';
    input.name = name;
    input.value = index;
    input.required = true;
    input.addEventListener('change', () => {
      feedback.hidden = true;
      field.removeAttribute('aria-describedby');
    });
    label.append(input, element('span', '«' + option + '»'));
    field.append(label);
  }
  field.append(feedback);
  return field;
}

function renderPractice() {
  const scene = practiceData.dialogs[stage];
  const answer = answers[stage];
  one('#practice-title').textContent = practiceData.title;
  one('#practice-intro').textContent = practiceData.intro;
  one('#practice-position').textContent = 'Этап ' + (stage + 1) + ' из ' + practiceData.dialogs.length;
  one('#practice-stage').textContent = scene.title;
  one('#practice-context').textContent = scene.context;
  const image = one('#practice-image');
  image.src = 'assets/' + scene.image;
  image.alt = scene.alt;

  const practice = one('#practice-main');
  const form = element('form', '', 'answers');
  const fields = [choiceField(scene, 0), choiceField(scene, 1)];
  const actions = element('div', '', 'actions');
  const submit = element('button', 'Проверить', 'button primary');
  submit.type = 'submit';
  actions.append(submit);
  form.append(...fields, actions);
  practice.replaceChildren(form);

  form.addEventListener('submit', event => {
    event.preventDefault();
    const selected = new FormData(form);
    const matches = ['move', 'reason'].map((name, group) => Number(selected.get(name)) === scene.key[group]);
    for (const [group, correct] of matches.entries()) {
      const feedback = one('.feedback', fields[group]);
      feedback.textContent = correct ? 'Верно' : scene.errors[group];
      feedback.classList.toggle('correct', correct);
      feedback.classList.toggle('hint', !correct);
      feedback.hidden = false;
      fields[group].setAttribute('aria-describedby', feedback.id);
    }
    if (matches.every(Boolean)) {
      for (const field of fields) field.disabled = true;
      const open = button('Открыть разбор', () => reviewDialog.showModal());
      actions.replaceChildren(open);
      open.focus();
    } else {
      answer.hadError = true;
      focusAt(one('.hint', form));
    }
  });

  one('#review-content').textContent = scene.review;
  reviewDialog.addEventListener('close', () => {
    if (answer.readReview) return;
    answer.readReview = true;
    if (stage === answers.length - 1) {
      go('results');
      return;
    }
    const next = button('К следующему этапу', () => {
      stage += 1;
      renderPractice();
      focusAt(one('#practice-position'));
    });
    const again = button('Посмотреть разбор ещё раз', () => reviewDialog.showModal(), true);
    actions.replaceChildren(next, again);
    next.focus();
  }, { once: true });
}

function renderResults() {
  const table = element('table', '', 'results-table');
  const header = table.createTHead().insertRow();
  for (const title of ['Этап', 'Результат']) {
    const cell = element('th', title);
    cell.scope = 'col';
    header.append(cell);
  }
  const body = table.createTBody();
  for (const [index, scene] of practiceData.dialogs.entries()) {
    const row = body.insertRow();
    const heading = element('th', scene.title);
    heading.scope = 'row';
    row.append(heading);
    const result = row.insertCell();
    result.textContent = answers[index].hadError ? 'Вам потребовалась подсказка. Возможно, стоит повторить материал.' : 'Верно с первой попытки';
  }
  const results = one('#practice-results');
  results.replaceChildren(table);
  if (answers.some(answer => answer.hadError)) {
    const recommendation = element('p', '', 'results-material');
    const link = element('a', 'К обучающей части');
    link.href = '#theory';
    link.addEventListener('click', event => {
      event.preventDefault();
      go('theory');
    });
    recommendation.append(link);
    results.append(recommendation);
  }
}
