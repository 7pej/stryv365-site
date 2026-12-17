/* STRYV365
   Shared behavior: header shadow, banner rotator, story rotator. */

document.addEventListener('DOMContentLoaded', function () {

  /* Drop a shadow under the header once the page moves. Keeps the
     header flush against the banner at the top of the page. */
  var header = document.querySelector('.header');
  if (header) {
    window.addEventListener('scroll', function () {
      header.classList.toggle('scrolled', window.scrollY > 8);
    });
  }

  /* Rotator.
     slides  - elements that take .active
     dots    - indicator buttons, pass [] if there are none
     prev    - back button or null
     next    - forward button or null
     delay   - ms between auto-advances */
  function rotator(slides, dots, prev, next, delay) {
    if (!slides.length) return;

    var index = 0;
    var timer;

    function show(n) {
      index = (n + slides.length) % slides.length;
      slides.forEach(function (slide, i) {
        slide.classList.toggle('active', i === index);
      });
      dots.forEach(function (dot, i) {
        dot.classList.toggle('active', i === index);
      });
    }

    function start() {
      timer = setInterval(function () { show(index + 1); }, delay);
    }

    function restart() {
      clearInterval(timer);
      start();
    }

    if (prev) prev.addEventListener('click', function () { show(index - 1); restart(); });
    if (next) next.addEventListener('click', function () { show(index + 1); restart(); });

    dots.forEach(function (dot, i) {
      dot.addEventListener('click', function () { show(i); restart(); });
    });

    start();
  }

  function all(selector) {
    return Array.prototype.slice.call(document.querySelectorAll(selector));
  }

  rotator(
    all('#banner .slide'),
    all('#banner-dots .dot'),
    document.getElementById('banner-prev'),
    document.getElementById('banner-next'),
    6000
  );

  rotator(
    all('#stories .story-slide'),
    [],
    document.getElementById('story-prev'),
    document.getElementById('story-next'),
    7500
  );

  /* Photo frame in News & Events. One image at a time, sliding upward.
     No controls by design, it just runs.

     items  - the .feed-item elements
     delay  - ms each photo stays put
     travel - ms the slide itself takes, must match the CSS transition */
  function photoFrame(items, delay, travel) {
    if (items.length < 2) return;

    var index = 0;

    setInterval(function () {
      var current = items[index];
      var next = items[(index + 1) % items.length];

      current.classList.replace('active', 'leaving');
      next.classList.add('active');

      // Once it has slid off the top, drop it back below the frame so it
      // can come around again. Transitions are off for that reset,
      // otherwise the photo visibly falls back down.
      setTimeout(function () {
        current.style.transition = 'none';
        current.classList.remove('leaving');
        void current.offsetHeight;
        current.style.transition = '';
      }, travel);

      index = (index + 1) % items.length;
    }, delay);
  }

  /* Every .feed on the page gets its own rotation, so a program page can
     use the same frame the home page does without borrowing its id. */
  all('.feed').forEach(function (frame) {
    photoFrame(Array.prototype.slice.call(frame.querySelectorAll('.feed-item')), 4500, 850);
  });

  /* Activity reel on the city pages. Same rotation as the photo frame, but
     each item is a photo and its write-up together. The items are stacked
     on top of each other and so have no height of their own, which would
     collapse the frame; this measures the tallest and holds the frame open
     at that height, then measures again whenever the width changes. */
  all('.reel').forEach(function (reel) {
    var items = Array.prototype.slice.call(reel.querySelectorAll('.reel-item'));
    if (!items.length) return;

    function fit() {
      reel.style.height = 'auto';
      var tallest = 0;
      items.forEach(function (item) {
        var h = item.getBoundingClientRect().height;
        if (h > tallest) tallest = h;
      });
      reel.style.height = tallest + 'px';
    }

    fit();
    window.addEventListener('resize', fit);
    // Images change the height once they land, so measure again then.
    all('.reel img').forEach(function (img) {
      if (!img.complete) img.addEventListener('load', fit);
    });

    photoFrame(items, 6000, 850);
  });

  /* Mobile menu. The nav is hidden under 1040px until this opens it. */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* Donation amount buttons. Picking one fills the custom field so the
     chosen value is always visible in one place. */
  var amounts = all('.amount');
  var custom = document.getElementById('custom-amount');
  amounts.forEach(function (btn) {
    btn.addEventListener('click', function () {
      amounts.forEach(function (b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
      if (custom && btn.dataset.amount) custom.value = btn.dataset.amount;
    });
  });

  /* Video slots. Put the video's address, or just its ID, in data-youtube
     on a .video block and this swaps the grey placeholder for a real
     player:

       <div class="video" data-youtube="https://youtu.be/d6gIHZKvSFg"></div>

     Every shape YouTube's Share button hands out is accepted, so the link
     can be pasted in exactly as copied. Leave the attribute empty and the
     placeholder stays, which is how the slots sit until someone has a
     video for them. */
  function youtubeId(value) {
    var v = (value || '').trim();
    if (!v) return '';
    if (/^[\w-]{11}$/.test(v)) return v;              // already a bare ID
    var m = v.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/);
    return m ? m[1] : '';
  }

  all('.video[data-youtube]').forEach(function (slot) {
    var id = youtubeId(slot.getAttribute('data-youtube'));
    if (!id) return;
    var frame = document.createElement('iframe');
    // nocookie is YouTube's own domain for embeds that do not set tracking
    // cookies until the viewer actually presses play.
    frame.src = 'https://www.youtube-nocookie.com/embed/' + id;
    frame.title = slot.getAttribute('data-title') || 'STRYV365 video';
    frame.loading = 'lazy';
    frame.allow = 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    frame.allowFullscreen = true;
    slot.innerHTML = '';
    slot.appendChild(frame);
  });

  /* Full-size photo viewer. One per page, built the first time a photo is
     clicked and reused after that. Whichever strip opened it hands over the
     list of photos, so the arrows step through that strip's set. */
  var viewer = null;

  function lightbox() {
    if (viewer) return viewer;

    var box = document.createElement('div');
    box.className = 'lightbox';
    box.hidden = true;
    box.innerHTML =
      '<button type="button" class="lb-close" aria-label="Close">'
      + '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">'
      + '<path d="M3 3l16 16M19 3L3 19" stroke="currentColor" stroke-width="2"/></svg></button>'
      + '<button type="button" class="lb-prev" aria-label="Previous photo">'
      + '<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">'
      + '<path d="M17 2L6 13l11 11" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>'
      + '<button type="button" class="lb-next" aria-label="Next photo">'
      + '<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">'
      + '<path d="M9 2l11 11L9 24" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>'
      + '<img alt=""><p></p>';
    document.body.appendChild(box);

    var img = box.querySelector('img');
    var caption = box.querySelector('p');
    var shots = [];
    var at = 0;
    var onClose = null;

    function show(n) {
      at = (n + shots.length) % shots.length;
      img.src = shots[at].src;
      img.alt = shots[at].alt;
      caption.textContent = shots[at].alt;
    }

    function close() {
      box.hidden = true;
      document.body.style.overflow = '';
      if (onClose) { onClose(); onClose = null; }
    }

    box.querySelector('.lb-close').addEventListener('click', close);
    box.querySelector('.lb-prev').addEventListener('click', function () { show(at - 1); });
    box.querySelector('.lb-next').addEventListener('click', function () { show(at + 1); });
    // Clicking the backdrop closes; clicking the photo or an arrow does not.
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    document.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(at - 1);
      if (e.key === 'ArrowRight') show(at + 1);
    });

    viewer = {
      open: function (list, index, whenClosed) {
        shots = list;
        onClose = whenClosed;
        show(index);
        box.hidden = false;
        // Stop the page itself scrolling behind the photo.
        document.body.style.overflow = 'hidden';
      }
    };
    return viewer;
  }

  /* Sliding photo strip. Shows three at a time and shifts one along on a
     timer. The markup holds each photo once; this clones the set so the
     track can keep moving the same way forever. At either end it jumps to
     the matching position in the other copy with the transition switched
     off, which cannot be seen because the frame is identical there.

     The arrows steer it without stopping it: using one restarts the timer
     so the next automatic move is a full interval away rather than landing
     straight after the press. Only the full-size viewer pauses it, and it
     picks up again when the viewer closes. */
  all('.strip').forEach(function (strip) {
    var track = strip.querySelector('.strip-track');
    if (!track) return;
    var originals = Array.prototype.slice.call(track.children);
    var count = originals.length;
    var section = strip.closest('section');
    var nav = section && section.querySelector('.strip-nav');

    if (count < 3) { if (nav) nav.hidden = true; return; }

    originals.forEach(function (item) { track.appendChild(item.cloneNode(true)); });

    var pos = 0;
    var timer = null;

    function stride() {
      var gap = parseFloat(getComputedStyle(track).gap) || 0;
      return track.children[0].getBoundingClientRect().width + gap;
    }

    function place(animate) {
      if (!animate) track.classList.add('no-anim');
      track.style.transform = 'translateX(' + (-pos * stride()) + 'px)';
      if (!animate) {
        void track.offsetHeight;              // commit before animating again
        track.classList.remove('no-anim');
      }
    }

    function next() {
      if (pos >= count) { pos = 0; place(false); }
      pos += 1; place(true);
    }

    function prev() {
      if (pos === 0) { pos = count; place(false); }
      pos -= 1; place(true);
    }

    function start() { if (!timer) timer = setInterval(next, 7200); }
    function pause() { clearInterval(timer); timer = null; }

    if (nav) {
      nav.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-strip]');
        if (!btn) return;
        if (btn.dataset.strip === 'next') next(); else prev();
        pause(); start();                     // full interval before the next one
      });
    }

    // A strip of cards rather than photos opts out of the viewer, but still
    // cycles and still answers its arrows. The photo list is gathered here
    // rather than up front, because a card strip has no photos to gather.
    if (!strip.hasAttribute('data-no-zoom')) {
      var shots = [];
      originals.forEach(function (item) {
        var img = item.querySelector('img');
        if (img) shots.push({ src: img.getAttribute('src'), alt: img.getAttribute('alt') || '' });
      });
      if (shots.length === count) {
        track.addEventListener('click', function (e) {
          if (e.target.tagName !== 'IMG') return;
          var item = e.target.closest('.strip-item');
          var i = Array.prototype.indexOf.call(track.children, item) % count;
          pause();
          lightbox().open(shots, i, start);
        });
      }
    }

    start();
  });

  /* Calendar. Everything past the first few entries starts hidden so the
     list does not take over the page; the button reveals the rest. */
  all('[data-cal-toggle]').forEach(function (btn) {
    var rest = document.getElementById(btn.getAttribute('data-cal-toggle'));
    if (!rest) return;
    btn.addEventListener('click', function () {
      var open = !rest.hidden;
      rest.hidden = open;
      btn.textContent = open ? btn.dataset.more : btn.dataset.less;
      btn.setAttribute('aria-expanded', open ? 'false' : 'true');
    });
  });

  /* Easter egg. Any .egg-spot on a portrait pops its sparkle for a moment
     when clicked. The image path rides on the element so this works at any
     folder depth, and the node is removed afterwards so repeat clicks
     always restart the animation rather than stacking up. */
  all('.egg-spot').forEach(function (spot) {
    spot.addEventListener('click', function () {
      var sparkle = document.createElement('img');
      sparkle.src = spot.getAttribute('data-sparkle');
      sparkle.className = 'egg-sparkle';
      sparkle.alt = '';
      spot.parentNode.appendChild(sparkle);
      sparkle.addEventListener('animationend', function () { sparkle.remove(); });
    });
  });

  /* Forms are drafts: nothing is wired to a backend yet, so intercept
     the submit and say so rather than reloading the page. */
  all('form[data-draft]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var note = form.querySelector('.form-result');
      if (note) {
        note.textContent = 'This form is a draft and is not connected yet. '
          + 'Email media@stryv365.org in the meantime.';
        note.hidden = false;
      }
    });
  });

});
