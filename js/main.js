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

  /* Sliding photo strip. Shows three at a time and shifts one along every
     few seconds. The markup holds each photo once; this duplicates the set
     so the track can keep moving the same way forever, then jumps back to
     the start without animation when it reaches the copy. The frame looks
     identical at that moment, so the jump cannot be seen. */
  all('.strip').forEach(function (strip) {
    var track = strip.querySelector('.strip-track');
    if (!track) return;
    var originals = Array.prototype.slice.call(track.children);
    if (originals.length < 4) return;         // nothing to slide past

    originals.forEach(function (item) { track.appendChild(item.cloneNode(true)); });

    var index = 0;
    function step() {
      var first = track.children[0];
      var gap = parseFloat(getComputedStyle(track).gap) || 0;
      var stride = first.getBoundingClientRect().width + gap;
      index += 1;
      track.style.transform = 'translateX(' + (-index * stride) + 'px)';
      if (index >= originals.length) {
        setTimeout(function () {
          track.classList.add('no-anim');
          index = 0;
          track.style.transform = 'translateX(0)';
          void track.offsetHeight;            // force the reset to apply
          track.classList.remove('no-anim');
        }, 900);                              // must outlast the CSS transition
      }
    }
    setInterval(step, 3600);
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
