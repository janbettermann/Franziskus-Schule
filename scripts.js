// Mobile-Menü: Hamburger → Slide-down-Panel unterhalb des Headers.
// Schließt auf Linkklick, Escape und Klick außerhalb. Keine Abhängigkeiten.

(function () {
  const header = document.querySelector('.site-header');
  if (!header) return;

  const toggle = header.querySelector('.mobile-toggle');
  const nav = header.querySelector('.main-nav');
  if (!toggle || !nav) return;

  // Ein paar a11y-Attribute nachrüsten, falls im Markup vergessen
  if (!nav.id) nav.id = 'main-nav';
  toggle.setAttribute('aria-controls', nav.id);
  toggle.setAttribute('aria-expanded', 'false');

  function setOpen(open) {
    header.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
    // Body-Scroll sperren, solange das Panel offen ist
    document.body.style.overflow = open ? 'hidden' : '';
  }

  toggle.addEventListener('click', function () {
    setOpen(!header.classList.contains('menu-open'));
  });

  // Auf Linkklick schließen — sinnvoll für Anker-Links auf derselben Seite
  nav.querySelectorAll('a').forEach(function (a) {
    a.addEventListener('click', function () {
      setOpen(false);
    });
  });

  // Escape schließt
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && header.classList.contains('menu-open')) {
      setOpen(false);
      toggle.focus();
    }
  });

  // Klick außerhalb des Headers schließt
  document.addEventListener('click', function (e) {
    if (!header.classList.contains('menu-open')) return;
    if (header.contains(e.target)) return;
    setOpen(false);
  });

  // Beim Wechsel auf Desktop-Breite Panel-State zurücksetzen
  const mq = window.matchMedia('(min-width: 901px)');
  function onBreakpoint(e) {
    if (e.matches) setOpen(false);
  }
  if (mq.addEventListener) mq.addEventListener('change', onBreakpoint);
  else if (mq.addListener) mq.addListener(onBreakpoint);
})();


// Hero-Bildfolge: Die Fotos im Hero blenden nacheinander weich über.
// - Ohne JavaScript bleibt das erste Bild stehen.
// - Wer am Gerät „Bewegung reduzieren" eingestellt hat, sieht ebenfalls nur
//   das erste Bild — kein automatischer Wechsel, keine Bedienelemente.
// - Der Pause-Knopf ist Pflicht für Inhalte, die sich von selbst bewegen
//   (WCAG 2.2.2). Zusätzlich pausiert der Wechsel, wenn der Tab verdeckt
//   ist oder der Hero aus dem Sichtfeld gescrollt wurde.
// - Die Folgebilder werden erst nach dem Seitenaufbau geladen, eines nach
//   dem anderen, jeweils bevor sie an der Reihe sind.

(function () {
  const buehne = document.querySelector('[data-bildfolge]');
  if (!buehne) return;

  let bilder = Array.prototype.slice.call(buehne.querySelectorAll('.hero-slide'));
  if (bilder.length < 2) return;

  const wenigBewegung = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (wenigBewegung.matches) return;

  const STANDZEIT = 6000; // Millisekunden je Bild; das Überblenden regelt das CSS

  const steuerung = buehne.querySelector('.hero-controls');
  const knopf = buehne.querySelector('.hero-pause');
  let punkte = Array.prototype.slice.call(buehne.querySelectorAll('.hero-dots span'));

  let aktuell = 0;
  let timer = null;
  let angehalten = false;
  let imSichtfeld = true;

  // Setzt die zurückgehaltenen Bildquellen ein und meldet, ob das Bild bereit ist
  function laden(bild) {
    const img = bild.querySelector('img');
    bild.querySelectorAll('source[data-srcset]').forEach(function (quelle) {
      quelle.srcset = quelle.dataset.srcset;
      quelle.removeAttribute('data-srcset');
    });
    if (img.dataset.src) {
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
    }
    // Schon fertig (geladen oder endgültig fehlgeschlagen)? Dann kommt kein Ereignis mehr.
    if (img.complete) return Promise.resolve(img.naturalWidth > 0);
    return new Promise(function (fertig) {
      img.addEventListener('load', function () { fertig(true); }, { once: true });
      img.addEventListener('error', function () { fertig(false); }, { once: true });
    });
  }

  // Lädt das nächste Bild schon im Hintergrund, damit der Wechsel nicht warten muss
  function vorladen() {
    if (bilder.length < 2) return;
    laden(bilder[(aktuell + 1) % bilder.length]);
  }

  function zeigen(index) {
    bilder.forEach(function (bild, i) {
      const aktiv = i === index;
      bild.classList.toggle('is-active', aktiv);
      if (aktiv) bild.removeAttribute('aria-hidden');
      else bild.setAttribute('aria-hidden', 'true');
    });
    punkte.forEach(function (punkt, i) {
      punkt.classList.toggle('is-active', i === index);
    });
    aktuell = index;
  }

  function planen() {
    clearTimeout(timer);
    timer = null;
    if (angehalten || !imSichtfeld || document.hidden || bilder.length < 2) return;
    timer = setTimeout(weiter, STANDZEIT);
  }

  function weiter() {
    const naechstes = (aktuell + 1) % bilder.length;
    const bild = bilder[naechstes];
    laden(bild).then(function (bereit) {
      if (bereit) {
        zeigen(naechstes);
      } else {
        // Bild lässt sich nicht laden: aus der Folge nehmen statt eine Lücke zu zeigen
        const punkt = punkte[naechstes];
        if (punkt) punkt.remove();
        bild.remove();
        bilder.splice(naechstes, 1);
        punkte.splice(naechstes, 1);
        if (aktuell >= bilder.length) aktuell = 0;
      }
      vorladen();
      planen();
    });
  }

  knopf.addEventListener('click', function () {
    angehalten = !angehalten;
    knopf.classList.toggle('is-paused', angehalten);
    knopf.setAttribute('aria-label', angehalten ? 'Bildwechsel fortsetzen' : 'Bildwechsel anhalten');
    planen();
  });

  document.addEventListener('visibilitychange', planen);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (eintraege) {
      imSichtfeld = eintraege[0].isIntersecting;
      planen();
    }, { threshold: 0.25 }).observe(buehne);
  }

  // Stellt jemand während des Besuchs auf „Bewegung reduzieren" um: sofort anhalten
  function beiEinstellungswechsel(e) {
    if (!e.matches) return;
    angehalten = true;
    clearTimeout(timer);
    steuerung.hidden = true;
  }
  if (wenigBewegung.addEventListener) wenigBewegung.addEventListener('change', beiEinstellungswechsel);
  else if (wenigBewegung.addListener) wenigBewegung.addListener(beiEinstellungswechsel);

  function starten() {
    steuerung.hidden = false;
    vorladen();
    planen();
  }

  // Erst loslegen, wenn die Seite fertig aufgebaut ist
  if (document.readyState === 'complete') starten();
  else window.addEventListener('load', starten, { once: true });
})();
