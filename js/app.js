/**
 * EDVisa Consultant — Shared Frontend Application
 * Forms → Forminit | AI → prepared for secure backend | Auth → Supabase (client key only)
 */
(function () {
  "use strict";

  const WA_NUMBER = "919084658567";
  const WA_MSG = encodeURIComponent(
    "Hello EDVisa, I would like to know more about your services."
  );

  // ---------- Header scroll + mobile nav ----------
  function initHeader() {
    const header = document.querySelector(".site-header");
    const toggle = document.querySelector(".nav-toggle");
    const mobile = document.querySelector(".nav-mobile");
    if (!header) return;

    const onScroll = () => {
      header.classList.toggle("scrolled", window.scrollY > 20);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (toggle && mobile) {
      toggle.addEventListener("click", () => {
        const open = mobile.classList.toggle("open");
        toggle.classList.toggle("open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
      mobile.querySelectorAll("a").forEach((a) => {
        a.addEventListener("click", () => {
          mobile.classList.remove("open");
          toggle.classList.remove("open");
          toggle.setAttribute("aria-expanded", "false");
        });
      });
    }
  }

  // ---------- Hero slider ----------
  function initHeroSliders() {
    document.querySelectorAll(".hero-slides").forEach((container) => {
      const slides = container.querySelectorAll(".hero-slide");
      if (slides.length < 2) return;
      let i = 0;
      slides[0].classList.add("active");
      setInterval(() => {
        slides[i].classList.remove("active");
        i = (i + 1) % slides.length;
        slides[i].classList.add("active");
      }, 2000);
    });
  }

  // ---------- Stats counters ----------
  function initCounters() {
    const section = document.querySelector(".stats-section");
    if (!section) return;
    const nums = section.querySelectorAll("[data-count]");
    let done = false;
    const run = () => {
      if (done) return;
      done = true;
      nums.forEach((el) => {
        const target = parseInt(el.getAttribute("data-count"), 10);
        const suffix = el.getAttribute("data-suffix") || "";
        const duration = 1400;
        const start = performance.now();
        const tick = (now) => {
          const p = Math.min((now - start) / duration, 1);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.floor(eased * target) + suffix;
          if (p < 1) requestAnimationFrame(tick);
          else el.textContent = target + suffix;
        };
        requestAnimationFrame(tick);
      });
    };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            run();
            io.disconnect();
          }
        },
        { threshold: 0.35 }
      );
      io.observe(section);
    } else run();
  }

  // ---------- WhatsApp ----------
  function initWhatsApp() {
    document.querySelectorAll("[data-wa]").forEach((el) => {
      el.setAttribute(
        "href",
        `https://wa.me/${WA_NUMBER}?text=${WA_MSG}`
      );
      el.setAttribute("target", "_blank");
      el.setAttribute("rel", "noopener noreferrer");
    });
  }

  // ---------- Sana AI (frontend demo; backend later) ----------
  const SANA_REPLIES = {
    visa: "Visa suitability depends on your goals, destination, qualifications and documents. Share your plans via consultation and our team will outline suitable pathways clearly. EDVisa does not guarantee outcomes.",
    countries:
      "Work destinations include Azerbaijan, Armenia, UK, Canada, Australia, Singapore, New Zealand, Russia, Fiji, Mauritius, many European countries, Dubai, Oman, Saudi Arabia, Qatar, Turkey, Taiwan, South Korea, Kuwait, Cyprus and Georgia. See the Countries page for the full list.",
    study:
      "Study options include pathways such as MBBS, MBA, Computer Science and Engineering. Destinations include the UK, Canada, Australia, Germany, New Zealand, Singapore, Russia and Azerbaijan. We help you understand eligibility and next steps.",
    work: "Work opportunities span factory, construction, agriculture, hospitality, IT, driving, logistics and more. See Work Opportunity → Overseas Careers for live posts, or book a consultation.",
    book: "You can book a free consultation using Book Consultation or the contact form. Hours: Mon–Sat 9:30 AM – 6:30 PM IST. Call +91 97185 61757 or WhatsApp +91 90846 58567.",
    documents:
      "Typical documents may include passport, photos, education certificates, experience letters and destination-specific forms. Exact lists depend on the route — we guide you after understanding your case.",
    contact:
      "Phone: +91 97185 61757 | WhatsApp: +91 90846 58567 | Email: contact@edvisa.in | Presence: Mohali, Kurukshetra, Noida, Canada, Belgium, Azerbaijan.",
    hello:
      "Hello! I’m Sana from EDVisa Consultant. I can help with study, work, travel and business plans. How can I assist you?",
    howare: "I’m doing well, thank you. How can I help with your study, work or travel plans today?",
    who: "I’m Sana, EDVisa’s website assistant. I help visitors understand services and how to book a consultation.",
    trained:
      "I was prepared by the EDVisa team using the company’s public website information so I can answer visitor questions clearly. For personal advice, please book a consultation.",
    whyname:
      "I’m called Sana — a name that suggests ease and a calm path, so you can ask about your international plans comfortably.",
    help: "I can explain EDVisa services, destinations, typical next steps, office hours, and how to book. Tell me your goal, or WhatsApp +91 90846 58567.",
    refuse:
      "I can help with EDVisa’s public services and how to reach the team. For anything internal, please email contact@edvisa.in.",
    default:
      "Thank you for your question. For personalised guidance, please book a free consultation or message us on WhatsApp +91 90846 58567.",
  };

  function sanaMatch(text) {
    const t = text.toLowerCase();
    if (/supabase|groq|grok|api key|password|admin panel|forminit|sql|edvisachd|service.role/.test(t))
      return SANA_REPLIES.refuse;
    if (/^(hi+|hii|hello+|hey+|namaste|namaskar|vanakkam|adaab|assalam|ayubowan|good morning|good afternoon|good evening)\b/.test(t.trim()))
      return SANA_REPLIES.hello;
    if (/how are you|kaise ho|kesi ho/.test(t)) return SANA_REPLIES.howare;
    if (/who trained|who made you|who created|source of/.test(t)) return SANA_REPLIES.trained;
    if (/why.*name|naam sana|why sana/.test(t)) return SANA_REPLIES.whyname;
    if (/who (are|r) you|your name|aap kaun|tum kaun/.test(t)) return SANA_REPLIES.who;
    if (/how (can|do) you help|what can you do|kaise help/.test(t)) return SANA_REPLIES.help;
    if (/visa|suitable|eligible/.test(t)) return SANA_REPLIES.visa;
    if (/countr|destination|cover/.test(t)) return SANA_REPLIES.countries;
    if (/stud|mbbs|mba|course|education/.test(t)) return SANA_REPLIES.study;
    if (/work|job|career|hiring/.test(t)) return SANA_REPLIES.work;
    if (/book|consult|appointment/.test(t)) return SANA_REPLIES.book;
    if (/document|paper|require/.test(t)) return SANA_REPLIES.documents;
    if (/contact|phone|email|whatsapp|call/.test(t)) return SANA_REPLIES.contact;
    return SANA_REPLIES.default;
  }


  function initSana() {
    const launcher = document.getElementById("sana-launcher");
    const panel = document.getElementById("sana-panel");
    const closeBtn = document.getElementById("sana-close");
    const form = document.getElementById("sana-form");
    const input = document.getElementById("sana-input");
    const messages = document.getElementById("sana-messages");
    const typing = document.getElementById("sana-typing");
    if (!launcher || !panel) return;

    const open = () => {
      panel.classList.add("open");
      panel.setAttribute("aria-hidden", "false");
      if (input) input.focus();
    };
    const close = () => {
      panel.classList.remove("open");
      panel.setAttribute("aria-hidden", "true");
    };

    launcher.addEventListener("click", open);
    if (closeBtn) closeBtn.addEventListener("click", close);

    const sanaHistory = [];

    function addMsg(text, who) {
      const div = document.createElement("div");
      div.className = "sana-msg " + who;

      // Render **bold** markers as real bold text, without interpreting HTML.
      if (who === "bot") {
        const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
        parts.forEach((part) => {
          if (part.startsWith("**") && part.endsWith("**")) {
            const strong = document.createElement("strong");
            strong.textContent = part.slice(2, -2);
            div.appendChild(strong);
          } else {
            div.appendChild(document.createTextNode(part));
          }
        });
      } else {
        div.textContent = text;
      }
      messages.appendChild(div);
      messages.scrollTop = messages.scrollHeight;
    }

    async function reply(userText) {
      if (typing) typing.classList.add("show");
      sanaHistory.push({ role: "user", content: userText });
      const cfg = window.EDVISA_CONFIG || {};
      const endpoint = cfg.ai && cfg.ai.endpoint;
      let text = sanaMatch(userText);
      if (endpoint && cfg.ai.enabled !== false) {
        try {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: (cfg.supabase && cfg.supabase.anonKey) || "",
            },
            body: JSON.stringify({
              message: userText,
              history: sanaHistory.slice(0, -1).slice(-8),
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data && data.reply) text = data.reply;
          }
        } catch (err) {
          /* trained local reply already in `text` */
        }
      }
      if (typing) typing.classList.remove("show");
      addMsg(text, "bot");
      sanaHistory.push({ role: "assistant", content: text });
      if (sanaHistory.length > 16) sanaHistory.splice(0, sanaHistory.length - 16);
    }


    if (form && input) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const v = input.value.trim();
        if (!v) return;
        addMsg(v, "user");
        input.value = "";
        reply(v);
      });
    }

    document.querySelectorAll("[data-sana-q]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const q = btn.getAttribute("data-sana-q");
        open();
        addMsg(q, "user");
        reply(q);
      });
    });
  }

  // ---------- Forms (Forminit) ----------
  function validateEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  }

  function setError(group, msg) {
    group.classList.add("has-error");
    const err = group.querySelector(".form-error");
    if (err) err.textContent = msg || "This field is required.";
  }

  function clearErrors(form) {
    form.querySelectorAll(".has-error").forEach((g) => g.classList.remove("has-error"));
  }

  function initEnquiryForms() {
    document.querySelectorAll("form[data-forminit]").forEach((form) => {
      // Submit in a hidden iframe so the browser stays on EDVisa. After the
      // provider responds, navigate the top-level page to our own thank-you page.
      const frameName = "edvisa-form-response";
      let frame = document.querySelector('iframe[name="' + frameName + '"]');
      if (!frame) {
        frame = document.createElement("iframe");
        frame.name = frameName;
        frame.title = "Form submission response";
        frame.hidden = true;
        document.body.appendChild(frame);
      }
      let submissionPending = false;
      let submittedAt = 0;
      frame.addEventListener("load", () => {
        if (!submissionPending || Date.now() - submittedAt < 250) return;
        submissionPending = false;
        window.location.assign(new URL("thank-you.html", window.location.href).href);
      });
      form.target = frameName;
      form.addEventListener("submit", (e) => {
        clearErrors(form);

        const name = form.querySelector('[name="fi-sender-fullName"]');
        const email = form.querySelector('[name="fi-sender-email"]');
        const mobile = form.querySelector('[data-mobile]');
        const message = form.querySelector('[name="fi-text-message"]');
        let ok = true;

        if (name && !name.value.trim()) {
          setError(name.closest(".form-group"), "Please enter your name.");
          ok = false;
        }
        if (email && !validateEmail(email.value.trim())) {
          setError(email.closest(".form-group"), "Enter a valid email address.");
          ok = false;
        }
        // Phone numbers are accepted as entered. Forminit's dedicated phone
        // field enforces E.164, so the form sends this value as a custom field.
        if (mobile) mobile.value = mobile.value.trim();
        if (message && message.value.trim().length < 10) {
          setError(message.closest(".form-group"), "Please write a short message (at least 10 characters).");
          ok = false;
        }

        if (!ok) {
          e.preventDefault();
          return;
        }

        const btn = form.querySelector('[type="submit"]');
        if (btn) {
          btn.disabled = true;
          btn.textContent = "Submitting...";
        }

        // Allow native POST into the hidden iframe; the load handler above
        // returns the visitor to this site's branded thank-you page.
        submissionPending = true;
        submittedAt = Date.now();
      });
    });
  }

  // ---------- Shared Supabase reviews ----------
  function reviewRatingLabel(v) {
    const labels = {10:"Outstanding",9:"Exceptional",8:"Excellent Experience",7:"Very Good",6:"Good Experience",5:"Satisfactory",4:"Fair Experience",3:"Needs Improvement",2:"Below Expectations",1:"Disappointing"};
    return labels[v] || "";
  }

  function renderPublicReviews(rows) {
    const list = document.getElementById("reviews-list");
    if (!list) return;
    if (!rows || !rows.length) {
      list.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:var(--muted)">No reviews yet.</p>';
      return;
    }
    list.innerHTML = rows.map((r) => {
      const rating = Number(r.rating) || 0;
      const stars = Math.min(5, Math.ceil(rating / 2));
      const image = r.image_url || "";
      const initial = escapeHtml((r.name || "C").trim().charAt(0).toUpperCase());
      return `<article class="review-card">
        <div class="review-header">
          ${image ? `<img class="review-avatar" src="${escapeHtml(image)}" alt="">` : `<div class="review-avatar" style="display:flex;align-items:center;justify-content:center;font-weight:700;color:var(--slate)">${initial}</div>`}
          <div>
            <strong>${escapeHtml(r.name || "Client")}</strong>
            <div class="review-rating">${rating}/10 — ${escapeHtml(reviewRatingLabel(rating))}</div>
            <div class="review-stars">${"★".repeat(stars)}${"☆".repeat(5-stars)}</div>
          </div>
        </div>
        <p>${escapeHtml(r.review || "")}</p>
        ${image ? `<img class="review-photo" src="${escapeHtml(image)}" alt="Review photo">` : ""}
      </article>`;
    }).join("");
  }

  function loadPublicReviews() {
    if (typeof window.edvisaSupabaseReady !== "function") return;
    window.edvisaSupabaseReady(function (sb) {
      if (!sb) return;
      sb.from("reviews")
        .select("id,name,rating,review,image_url,created_at")
        .eq("is_archived", false)
        .order("created_at", { ascending: false })
        .then(function (res) {
          if (res.error) {
            console.error("EDVisa reviews load:", res.error);
            return;
          }
          renderPublicReviews(res.data || []);
        });
    });
  }

  function initReviewForm() {
    const form = document.getElementById("review-form");
    if (!form) return;

    const ratingSelect = form.querySelector("#rating-select") || form.querySelector('[name="rating"]');
    const ratingLabel = document.getElementById("rating-label");
    const labels = {10:"Outstanding",9:"Exceptional",8:"Excellent Experience",7:"Very Good",6:"Good Experience",5:"Satisfactory",4:"Fair Experience",3:"Needs Improvement",2:"Below Expectations",1:"Disappointing"};

    if (ratingSelect) ratingSelect.addEventListener("change", () => {
      const v = parseInt(ratingSelect.value, 10);
      if (ratingLabel && v) ratingLabel.textContent = `${v}/10 — ${labels[v]}`;
      else if (ratingLabel) ratingLabel.textContent = "";
    });

    const reviewText = form.querySelector('[name="review"]');
    const wordCount = document.getElementById("word-count");
    if (reviewText && wordCount) reviewText.addEventListener("input", () => {
      const words = reviewText.value.trim().split(/\s+/).filter(Boolean).length;
      wordCount.textContent = words + (words === 1 ? " word" : " words");
    });

    const fileInput = form.querySelector('[name="image"]');
    const previewWrap = document.getElementById("image-preview");
    if (fileInput && previewWrap) {
      fileInput.addEventListener("change", () => {
        previewWrap.innerHTML = "";
        const file = fileInput.files[0];
        if (!file) return;
        const allowed = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"];
        if (!allowed.includes(file.type)) { alert("Please upload PNG, JPEG, WEBP or GIF."); fileInput.value = ""; return; }
        if (file.size > 10 * 1024 * 1024) { alert("Image must be under 10 MB."); fileInput.value = ""; return; }
        const img = document.createElement("img");
        img.src = URL.createObjectURL(file); img.alt = "Preview";
        const wrap = document.createElement("div"); wrap.className = "upload-preview";
        const rm = document.createElement("button"); rm.type = "button"; rm.className = "remove-img"; rm.setAttribute("aria-label", "Remove image"); rm.textContent = "×";
        rm.addEventListener("click", () => { fileInput.value = ""; previewWrap.innerHTML = ""; });
        wrap.appendChild(img); wrap.appendChild(rm); previewWrap.appendChild(wrap);
      });
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      clearErrors(form);
      const name = form.querySelector('[name="name"]');
      const services = form.querySelector('[name="services"]');
      const review = form.querySelector('[name="review"]');
      let ok = true;
      if (!name.value.trim()) { setError(name.closest(".form-group")); ok = false; }
      if (!services.value) { setError(services.closest(".form-group"), "Select a service."); ok = false; }
      const selectedRating = ratingSelect ? parseInt(ratingSelect.value, 10) : 0;
      if (!selectedRating) { alert("Please select a rating from 1 to 10."); ok = false; }
      const words = review.value.trim().split(/\s+/).filter(Boolean).length;
      if (words < 10) { setError(review.closest(".form-group"), "Please write at least 10 words."); ok = false; }
      if (!ok) return;

      const btn = form.querySelector('[type="submit"]');
      if (btn) { btn.disabled = true; btn.textContent = "Publishing…"; }
      const file = fileInput && fileInput.files[0];
      const save = function (imageUrl) {
        if (typeof window.edvisaSupabaseReady !== "function") {
          alert("The review service is temporarily unavailable. Please try again.");
          if (btn) { btn.disabled = false; btn.textContent = "Publish Review"; }
          return;
        }
        window.edvisaSupabaseReady(function (sb) {
          if (!sb) { alert("The review service is temporarily unavailable. Please try again."); if (btn) { btn.disabled=false; btn.textContent="Publish Review"; } return; }
          sb.from("reviews").insert({
            name: name.value.trim(),
            rating: selectedRating,
            review: review.value.trim(),
            image_url: imageUrl || "",
            is_archived: false
          }).select("id,name,rating,review,image_url,created_at").single().then(function (res) {
            if (res.error) {
              console.error("EDVisa review save:", res.error);
              alert("Your review could not be published. Please try again.");
              return;
            }
            renderPublicReviews([res.data].concat((window.__edvisaReviews || []).filter(function(x){return x.id !== res.data.id;})));
            window.__edvisaReviews = [res.data].concat((window.__edvisaReviews || []).filter(function(x){return x.id !== res.data.id;}));
            form.reset();
            if (ratingLabel) ratingLabel.textContent = "";
            if (previewWrap) previewWrap.innerHTML = "";
            if (wordCount) wordCount.textContent = "0 words";
            alert("Thank you! Your review has been published.");
          }).finally(function () { if (btn) { btn.disabled = false; btn.textContent = "Publish Review"; } });
        });
      };
      if (file) {
        const reader = new FileReader();
        reader.onload = function () { save(String(reader.result || "")); };
        reader.onerror = function () { alert("The image could not be read. Please try again."); if (btn) { btn.disabled=false; btn.textContent="Publish Review"; } };
        reader.readAsDataURL(file);
      } else save("");
    });
    loadPublicReviews();
  }

  // ---------- Consultation modal helper ----------
  function initConsultationLinks() {
    document.querySelectorAll("[data-open-consultation]").forEach((el) => {
      el.addEventListener("click", (e) => {
        const target = document.getElementById("consultation-form") || document.querySelector("form[data-forminit]");
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          const name = target.querySelector('[name="name"]');
          if (name) setTimeout(() => name.focus(), 400);
        }
      });
    });
  }

  // ---------- Active nav ----------
  function setActiveNav() {
    const path = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    document.querySelectorAll(".nav-desktop a, .nav-mobile a").forEach((a) => {
      const href = (a.getAttribute("href") || "").toLowerCase();
      if (href === path || (path === "" && href === "index.html") || (path === "index.html" && href === "./") || href.endsWith(path)) {
        a.classList.add("active");
      }
    });
  }

  // ---------- Init ----------
  function initMobileInputs() {
    document.querySelectorAll('input[data-mobile]').forEach((inp) => {
      inp.setAttribute("inputmode", "numeric");
      inp.setAttribute("maxlength", "12");
      inp.setAttribute("pattern", "[0-9]*");
      inp.addEventListener("input", () => {
        inp.value = inp.value.replace(/\D/g, "").slice(0, 12);
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initMobileInputs();
    initHeader();
    initHeroSliders();
    initCounters();
    initWhatsApp();
    initSana();
    initEnquiryForms();
    initReviewForm();
    loadPublicReviews();
    initConsultationLinks();
    setActiveNav();
  });
})();
