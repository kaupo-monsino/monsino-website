'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

// Keep the slides under the reader's control.
const hero = $('.hero');
const slides = $$('.story');
const scenes = $$('.scene');
let slide = 0;
function showSlide(index) {
  slide = (index + slides.length) % slides.length;
  slides.forEach((item, i) => {
    const active = slide === i;
    item.classList.toggle('current', active);
    scenes[i].classList.toggle('current', active);
    item.inert = !active;
    item.setAttribute('aria-hidden', String(!active));
  });
  $('#current').textContent = String(slide + 1).padStart(2, '0');
  $('.progress-rail span').style.transform = 'translateX(' + slide * 100 + '%)';
}
$('.next').addEventListener('click', () => showSlide(slide + 1));
$('.prev').addEventListener('click', () => showSlide(slide - 1));
hero.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  const onLink = event.target.closest('.story');
  showSlide(slide + (event.key === 'ArrowRight' ? 1 : -1));
  if (onLink) $('.story.current a').focus({preventScroll:true});
});
let start;
hero.addEventListener('touchstart', event => {
  start = event.touches.length === 1 && !event.target.closest('button,a') ? event.touches[0] : null;
}, {passive:true});
hero.addEventListener('touchend', event => {
  if (!start) return;
  const dx = event.changedTouches[0].clientX - start.clientX;
  const dy = event.changedTouches[0].clientY - start.clientY;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8) showSlide(slide + (dx > 0 ? -1 : 1));
  start = null;
}, {passive:true});

// Responsive navigation and deep links.
const header = $('#masthead');
const menu = $('.menu-toggle');
const links = $$('.navigation a');
const sections = links.map(link => $(link.hash));
const onMobile = matchMedia('(max-width:760px)');
function setMenu(open) {
  header.classList.toggle('expanded', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
menu.addEventListener('click', () => {
  const opening = !header.classList.contains('expanded');
  setMenu(opening);
  if (opening) links[0].focus({preventScroll:true});
});
onMobile.addEventListener('change', () => setMenu(false));
document.addEventListener('click', event => {
  if (event.target.closest('a') || !header.contains(event.target)) setMenu(false);
  if (event.target.closest('.wordmark')) showSlide(0);
  const target = event.target.closest('[data-open]');
  if (target) document.getElementById(target.dataset.open).open = true;
});
document.addEventListener('focusin', event => {
  if (!header.contains(event.target) && header.classList.contains('expanded')) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('expanded')) {
    setMenu(false);
    menu.focus();
  }
});
function updateHeader() {
  header.classList.toggle('scrolled', window.scrollY > 26);
  const line = Math.min(205, innerHeight * .3);
  const active = sections.findLastIndex(section => section.getBoundingClientRect().top <= line);
  links.forEach((link, index) => {
    if (active === index) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
let queued = false;
function requestUpdate() {
  if (!queued) requestAnimationFrame(() => { updateHeader(); queued = false; });
  queued = true;
}
window.addEventListener('scroll', requestUpdate, {passive:true});
window.addEventListener('resize', requestUpdate);
window.addEventListener('pageshow', updateHeader);
updateHeader();

const topics = $$('.topics details');
topics.forEach(item => item.addEventListener('toggle', () => {
  if (!item.open) return;
  const summary = item.querySelector('summary');
  const before = summary.getBoundingClientRect().top;
  topics.forEach(other => { if (other !== item) other.open = false; });
  const after = summary.getBoundingClientRect().top;
  if (after < header.offsetHeight && before >= header.offsetHeight && summary === document.activeElement) {
    item.scrollIntoView({block:'start', behavior:'instant'});
  }
}));
function openTopicFromLink() {
  const topic = topics.find(item => '#' + item.id === location.hash);
  if (topic) {
    topics.forEach(item => { item.open = item === topic; });
    topic.scrollIntoView({block:'start', behavior:'instant'});
  }
}
window.addEventListener('hashchange', openTopicFromLink);
openTopicFromLink();

// The example uses monthly fees and a common scale for both bars.
const revenue = $('#revenue');
const euros = new Intl.NumberFormat('en-IE', {style:'currency',currency:'EUR',maximumFractionDigits:0});
function compare(value) {
  const a = Math.round(value * 8 / 100);
  const b = Math.round(value * 6 / 100) + 5000;
  return {a, b, delta:Math.abs(a - b), winner:a === b ? null : a < b ? 'A' : 'B'};
}
function updateComparison() {
  const value = Number(revenue.value);
  const {a,b,winner,delta} = compare(value);
  const maxCost = compare(Number(revenue.max)).a;
  const position = (value - revenue.min) / (revenue.max - revenue.min);
  revenue.style.setProperty('--position', position * 100 + '%');
  revenue.setAttribute('aria-valuetext', euros.format(value) + ' per month');
  $('#amount').textContent = euros.format(value);
  $('#fee-a').textContent = euros.format(a);
  $('#fee-b').textContent = euros.format(b);
  $('#bar-a').style.width = a / maxCost * 100 + '%';
  $('#bar-b').style.width = b / maxCost * 100 + '%';
  $('#verdict').textContent = winner
    ? 'Offer ' + winner + ' saves ' + euros.format(delta) + ' a month.'
    : 'Both offers cost ' + euros.format(a) + ' a month.';
  $('#crossing').textContent = winner ? 'Show break-even' : 'Reset example';
}
revenue.addEventListener('input', updateComparison);
$('#crossing').addEventListener('click', () => {
  revenue.value = revenue.value === '250000' ? revenue.defaultValue : '250000';
  updateComparison();
});
updateComparison();

const copyButton = $('#copy-mail');
const statusText = $('.copy-status');
let clearMessage;
copyButton.addEventListener('click', async () => {
  const address = $('.email');
  let copied = false;
  try {
    await navigator.clipboard.writeText(address.textContent.trim());
    copied = true;
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(address);
    selection.removeAllRanges();
    selection.addRange(range);
    try { copied = document.execCommand('copy'); } catch { /* Leave the address selected. */ }
    if (copied) selection.removeAllRanges();
  }
  clearTimeout(clearMessage);
  statusText.textContent = copied ? 'Email address copied' : 'Address selected. Use your device’s copy command.';
  clearMessage = setTimeout(() => { statusText.textContent = ''; }, 3500);
});

// Show Estonian local time regardless of where the visitor is.
const localTime = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Tallinn',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function updateClock() {
  const now = new Date();
  $('#clock').textContent = localTime.format(now);
  $('#clock').dateTime = now.toISOString();
  $('#year').textContent = new Intl.DateTimeFormat('en',{timeZone:'Europe/Tallinn',year:'numeric'}).format(now);
}
updateClock();
setInterval(updateClock, 30000);
