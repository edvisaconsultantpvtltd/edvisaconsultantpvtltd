/**
 * EDVisa Admin — Supabase Authentication + admin UI.
 */
(function () {
  "use strict";
  var cfg = window.EDVISA_CONFIG || {};
  var INACTIVITY = cfg.inactivityMs || 60000;
  var KEY_JOBS = "edvisa_hiring_posts";
  var KEY_REVIEWS = "edvisa_admin_reviews";
  var PRIMARY_ADMINS = ["contact@edvisa.in"];
  var STAFF = ["edvisachd@gmail.com", "edvisaconsultantpvtltd@gmail.com", "consult@edvisa.in"];

  var ALL_ACCOUNTS = PRIMARY_ADMINS.concat(STAFF);

  var loginView = document.getElementById("login-view");
  var dashView = document.getElementById("dashboard-view");
  var loginForm = document.getElementById("login-form");
  var loginError = document.getElementById("login-error");
  var sessionUser = document.getElementById("session-user");
  var sessionRole = document.getElementById("session-role");
  var logoutBtn = document.getElementById("logout-btn");
  var forgotPasswordLink = document.getElementById("forgot-password-link");
  var forgotPasswordMsg = document.getElementById("forgot-password-msg");
  var loginSubmit = document.getElementById("login-submit");
  var inactivityTimer = null;
  var currentUser = null;
  var jobImageDataUrls = [];
  var reviewImageDataUrl = "";
  var jobCache = [];
  var reviewCache = [];
  var filePickerActive = false;
  var filePickerTimer = null;

  function loadJobs() { return jobCache.slice(); }
  function loadReviews() { return reviewCache.slice(); }

  function refreshSharedData(done) {
    if (typeof window.edvisaSupabaseReady !== "function") { if (done) done(false); return; }
    window.edvisaSupabaseReady(function (sb) {
      if (!sb) { if (done) done(false); return; }
      Promise.all([
        sb.from("reviews").select("id,name,rating,review,image_url,is_archived,created_at,updated_at").order("created_at", { ascending: false }),
        sb.from("hiring_posts").select("id,country,title,city,type,salary,interview,requirements,description,images,status,live,is_archived,created_at,updated_at").order("created_at", { ascending: false })
      ]).then(function (results) {
        if (results[0].error) throw results[0].error;
        if (results[1].error) throw results[1].error;
        reviewCache = (results[0].data || []).map(function(r){ return Object.assign({}, r, { hidden: !!r.is_archived, image: r.image_url || "" }); });
        jobCache = (results[1].data || []).map(function(j){ return Object.assign({}, j, { hidden: !!j.is_archived, image: (j.images && j.images[0]) || "" }); });
        if (done) done(true);
      }).catch(function (err) {
        console.error("EDVisa shared data load:", err);
        if (done) done(false);
      });
    });
  }

  function saveReviewDb(item, id, done) {
    window.edvisaSupabaseReady(function(sb){
      if (!sb) { alert("Supabase is unavailable. Please try again."); if(done)done(false); return; }
      var payload = { name:item.name, rating:item.rating, review:item.review, image_url:item.image || "", is_archived:!!item.hidden };
      var q = id ? sb.from("reviews").update(payload).eq("id", id) : sb.from("reviews").insert(payload);
      q.select("id,name,rating,review,image_url,is_archived,created_at,updated_at").single().then(function(res){
        if(res.error){ console.error(res.error); alert("This review could not be saved. Please try again."); if(done)done(false); return; }
        var r=Object.assign({},res.data,{hidden:!!res.data.is_archived,image:res.data.image_url||""});
        if(id){ reviewCache=reviewCache.map(function(x){return x.id===id?r:x;}); } else reviewCache.unshift(r);
        if(done)done(true);
      });
    });
  }

  function saveJobDb(item, id, done) {
    window.edvisaSupabaseReady(function(sb){
      if (!sb) { alert("Supabase is unavailable. Please try again."); if(done)done(false); return; }
      var payload = { country:item.country,title:item.title,city:item.city,type:item.type,salary:item.salary,interview:item.interview,requirements:item.requirements,description:item.description,images:item.images || [],status:item.status || "open",live:item.live !== false,is_archived:!!item.hidden };
      var q = id ? sb.from("hiring_posts").update(payload).eq("id", id) : sb.from("hiring_posts").insert(payload);
      q.select("id,country,title,city,type,salary,interview,requirements,description,images,status,live,is_archived,created_at,updated_at").single().then(function(res){
        if(res.error){ console.error(res.error); alert("This hiring post could not be saved. Please try again."); if(done)done(false); return; }
        var j=Object.assign({},res.data,{hidden:!!res.data.is_archived,image:(res.data.images&&res.data.images[0])||""});
        if(id){ jobCache=jobCache.map(function(x){return x.id===id?j:x;}); } else jobCache.unshift(j);
        if(done)done(true);
      });
    });
  }
  function escapeHtml(s) {
    var d = document.createElement("div");
    d.textContent = s || "";
    return d.innerHTML;
  }

  function isPrimaryAdmin(email) {
    return PRIMARY_ADMINS.indexOf((email || "").toLowerCase()) !== -1;
  }
  function isAllowedEmail(email) {
    return ALL_ACCOUNTS.indexOf((email || "").toLowerCase().trim()) !== -1;
  }

  function clearSensitiveForms() {
    var login = document.getElementById("login-form");
    if (login) login.reset();
    var le = document.getElementById("login-email");
    var lp = document.getElementById("login-password");
    if (le) le.value = "";
    if (lp) { lp.value = ""; lp.type = "password"; }
    var tp = document.getElementById("toggle-login-pw");
    if (tp) tp.textContent = "View";

    var pw = document.getElementById("password-form");
    if (pw) pw.reset();
    ["cur-pw", "new-pw", "confirm-pw"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { el.value = ""; el.type = "password"; }
    });
    document.querySelectorAll(".toggle-pw").forEach(function (btn) { btn.textContent = "View"; });
  }

  function clearLocalSupabaseAuth() {
    try {
      Object.keys(localStorage).forEach(function (key) {
        if (/^sb-[^-]+-auth-token$/i.test(key) || /^sb-.*-auth-token$/i.test(key)) {
          localStorage.removeItem(key);
        }
      });
    } catch (e) {}
    try {
      Object.keys(sessionStorage).forEach(function (key) {
        if (/admin|auth|session/i.test(key)) sessionStorage.removeItem(key);
      });
    } catch (e) {}
  }

  function showLogin() {
    if (loginView) loginView.classList.remove("admin-hidden");
    if (dashView) dashView.classList.add("admin-hidden");
    currentUser = null;
    clearSensitiveForms();
  }

  function showDash(email, role) {
    currentUser = email;
    role = role || (isPrimaryAdmin(email) ? "primary" : "staff");
    if (loginView) loginView.classList.add("admin-hidden");
    if (dashView) dashView.classList.remove("admin-hidden");
    if (sessionUser) sessionUser.textContent = email;
    if (sessionRole) sessionRole.textContent = "Role: " + (role === "primary" ? "Admin" : "Authorised");
    resetInactivity();

    var navAccount = document.getElementById("nav-account");
    var pwSec = document.getElementById("password-section");
    var pwMsg = document.getElementById("pw-restricted-msg");
    if (isPrimaryAdmin(email)) {
      if (navAccount) navAccount.style.display = "";
      if (pwSec) pwSec.style.display = "";
      if (pwMsg) pwMsg.textContent = "As the Admin account, you can change passwords for the accounts below.";
    } else {
      if (navAccount) navAccount.style.display = "none";
      if (pwSec) pwSec.style.display = "none";
      if (pwMsg) pwMsg.textContent = "Password changes are managed by the Admin account.";
      // if staff somehow on account tab, switch to dash
      var accPanel = document.getElementById("panel-account");
      if (accPanel && accPanel.classList.contains("active")) {
        document.querySelectorAll("[data-tab]").forEach(function (a) { a.classList.remove("active"); });
        document.querySelector('[data-tab="dash"]').classList.add("active");
        document.querySelectorAll(".admin-panel").forEach(function (p) { p.classList.remove("active"); });
        document.getElementById("panel-dash").classList.add("active");
      }
    }

    refreshSharedData(function(ok){
      if (!ok) { alert("Could not load shared Reviews and Hiring data from Supabase."); }
      renderReviews();
      renderJobs();
      updateStats();
    });
  }

  function resetInactivity() {
    if (inactivityTimer) clearTimeout(inactivityTimer);
    inactivityTimer = setTimeout(function () {
      if (typeof window.edvisaSupabaseReady === "function") {
        window.edvisaSupabaseReady(function (sb) {
          if (sb) {
            sb.auth.signOut({ scope: "local" }).finally(function () {
              logout("Session ended due to inactivity.");
            });
          } else {
            logout("Session ended due to inactivity.");
          }
        });
      } else {
        logout("Session ended due to inactivity.");
      }
    }, INACTIVITY);
  }

  function logout(msg) {
    if (inactivityTimer) clearTimeout(inactivityTimer);
    inactivityTimer = null;
    clearLocalSupabaseAuth();
    clearSensitiveForms();
    showLogin();
    if (loginError) {
      if (msg) {
        loginError.style.display = "block";
        loginError.textContent = msg;
      } else {
        loginError.style.display = "none";
        loginError.textContent = "";
      }
    }
  }

  function signOutAndThen(msg, redirect) {
    if (inactivityTimer) clearTimeout(inactivityTimer);
    inactivityTimer = null;
    var finish = function () {
      clearLocalSupabaseAuth();
      clearSensitiveForms();
      showLogin();
      if (redirect) window.location.replace(redirect);
      else if (msg && loginError) {
        loginError.style.display = "block";
        loginError.textContent = msg;
      }
    };

    if (typeof window.edvisaSupabaseReady !== "function") { finish(); return; }
    window.edvisaSupabaseReady(function (sb) {
      if (!sb) { finish(); return; }
      sb.auth.signOut({ scope: "local" }).then(finish).catch(finish);
    });
  }

  function handleAdminPageExit() {
    if (!currentUser) return;
    clearLocalSupabaseAuth();
    clearSensitiveForms();
    try {
      if (window.edvisaSb && window.edvisaSb.auth) {
        window.edvisaSb.auth.signOut({ scope: "local" });
      }
    } catch (e) {}
    currentUser = null;
  }
  if (loginForm) {
    loginForm.addEventListener("submit", function (e) {
      e.preventDefault();

      var email = (document.getElementById("login-email").value || "").trim().toLowerCase();
      var password = document.getElementById("login-password").value || "";

      if (loginError) {
        loginError.style.display = "none";
        loginError.textContent = "";
      }
      if (forgotPasswordMsg) {
        forgotPasswordMsg.style.display = "none";
        forgotPasswordMsg.textContent = "";
      }

      if (!isAllowedEmail(email)) {
        if (loginError) {
          loginError.style.display = "block";
          loginError.textContent = "This account is not authorised for the EDVisa admin panel.";
        }
        return;
      }

      if (!password) {
        if (loginError) {
          loginError.style.display = "block";
          loginError.textContent = "Please enter your password.";
        }
        return;
      }

      if (typeof window.edvisaSupabaseReady !== "function") {
        if (loginError) {
          loginError.style.display = "block";
          loginError.textContent = "The sign-in service is temporarily unavailable. Please try again.";
        }
        return;
      }

      if (loginSubmit) {
        loginSubmit.disabled = true;
        loginSubmit.textContent = "Signing in…";
      }

      window.edvisaSupabaseReady(function (sb) {
        if (!sb) {
          if (loginError) {
            loginError.style.display = "block";
            loginError.textContent = "The sign-in service is temporarily unavailable. Please refresh and try again.";
          }
          if (loginSubmit) {
            loginSubmit.disabled = false;
            loginSubmit.textContent = "Sign In";
          }
          return;
        }

        sb.auth.signInWithPassword({ email: email, password: password }).then(function (res) {
          if (res.error) {
            console.error("EDVisa admin login:", res.error);
            if (loginError) {
              loginError.style.display = "block";
              var msg = res.error.message || "Sign-in failed.";
              if (/invalid login credentials/i.test(msg)) {
                msg = "Invalid email or password. The account exists and is confirmed, so check the password entered or use Forgot password.";
              } else if (/email not confirmed/i.test(msg)) {
                msg = "This account is not ready for sign-in. Please contact the administrator.";
              } else if (/too many requests|rate limit/i.test(msg)) {
                msg = "Too many sign-in attempts. Please wait a few minutes and try again.";
              }
              loginError.textContent = msg;
            }
            return;
          }

          var user = res.data && res.data.user;
          var signedEmail = (user && user.email) || email;

          if (!user || !isAllowedEmail(signedEmail)) {
            sb.auth.signOut();
            if (loginError) {
              loginError.style.display = "block";
              loginError.textContent = "This authenticated account is not authorised for the EDVisa admin panel.";
            }
            return;
          }

          /*
           * The Auth session is now established. supabase-js stores the session
           * and automatically sends the user's JWT in Authorization when an
           * authenticated Edge Function is invoked.
           */
          showDash(signedEmail.toLowerCase(), signedEmail.toLowerCase() === "contact@edvisa.in" ? "primary" : "staff");
        }).finally(function () {
          if (loginSubmit) {
            loginSubmit.disabled = false;
            loginSubmit.textContent = "Sign In";
          }
        });
      });
    });
  }

  // Password recovery uses Supabase Auth; no password is ever stored in localStorage.
  if (forgotPasswordLink) {
    forgotPasswordLink.addEventListener("click", function (e) {
      e.preventDefault();

      var emailInput = document.getElementById("login-email");
      var email = (emailInput && emailInput.value || "").trim().toLowerCase();

      if (!isAllowedEmail(email)) {
        if (loginError) {
          loginError.style.display = "block";
          loginError.textContent = "Enter one of the authorised EDVisa admin email addresses first.";
        }
        if (emailInput) emailInput.focus();
        return;
      }

      if (typeof window.edvisaSupabaseReady !== "function") {
        if (loginError) {
          loginError.style.display = "block";
          loginError.textContent = "The sign-in service is temporarily unavailable. Please refresh and try again.";
        }
        return;
      }

      window.edvisaSupabaseReady(function (sb) {
        if (!sb) {
          if (loginError) {
            loginError.style.display = "block";
            loginError.textContent = "The sign-in service is temporarily unavailable. Please refresh and try again.";
          }
          return;
        }

        var redirectTo = window.location.origin + window.location.pathname.replace(/admin\.html$/i, "update-password.html");
        sb.auth.resetPasswordForEmail(email, { redirectTo: redirectTo }).then(function (res) {
          if (res.error) {
            if (forgotPasswordMsg) {
              forgotPasswordMsg.style.display = "block";
              forgotPasswordMsg.style.color = "var(--slate)";
              forgotPasswordMsg.textContent = res.error.message || "Could not send the password reset email.";
            }
            return;
          }

          if (forgotPasswordMsg) {
            forgotPasswordMsg.style.display = "block";
            forgotPasswordMsg.style.color = "var(--slate)";
            forgotPasswordMsg.textContent = "If the account is eligible, a password reset email has been sent. Check the inbox and spam folder.";
          }
        });
      });
    });
  }


  if (logoutBtn) {
    logoutBtn.addEventListener("click", function (e) {
      e.preventDefault();
      signOutAndThen("You have been logged out.", "index.html");
    });
  }

  document.querySelectorAll("[data-tab]").forEach(function (link) {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      var tab = link.getAttribute("data-tab");
      if (tab === "account" && !isPrimaryAdmin(currentUser)) {
        alert("Only the Admin account can change passwords.");
        return;
      }
      document.querySelectorAll("[data-tab]").forEach(function (a) { a.classList.remove("active"); });
      link.classList.add("active");
      document.querySelectorAll(".admin-panel").forEach(function (p) { p.classList.remove("active"); });
      var panel = document.getElementById("panel-" + tab);
      if (panel) panel.classList.add("active");
      resetInactivity();
    });
  });

  ["mousemove", "keydown", "click", "scroll", "touchstart"].forEach(function (ev) {
    document.addEventListener(ev, function () { if (currentUser) resetInactivity(); }, { passive: true });
  });

  // File pickers can temporarily hide the document on mobile. Do not treat
  // opening the native image picker as leaving the admin page.
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest('input[type="file"]') : null;
    if (el) {
      filePickerActive = true;
      if (filePickerTimer) clearTimeout(filePickerTimer);
      filePickerTimer = setTimeout(function () { filePickerActive = false; }, 45000);
    }
  }, true);
  document.addEventListener("change", function (e) {
    if (e.target && e.target.type === "file") {
      filePickerActive = false;
      if (filePickerTimer) clearTimeout(filePickerTimer);
      filePickerTimer = null;
    }
  }, true);

  // Security policy: leaving the admin page, minimizing the browser, or switching
  // away from the tab immediately ends the local admin session, except while a
  // native file picker is open for an admin upload.
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden" && currentUser && !filePickerActive) handleAdminPageExit();
  });
  window.addEventListener("pagehide", function () {
    if (currentUser) handleAdminPageExit();
  });
  window.addEventListener("pageshow", function () {
    clearSensitiveForms();
    if (typeof window.edvisaSupabaseReady !== "function") { showLogin(); return; }
    window.edvisaSupabaseReady(function (sb) {
      if (!sb) { showLogin(); return; }
      sb.auth.getSession().then(function (res) {
        var session = res.data && res.data.session;
        var user = session && session.user;
        var em = user && user.email;
        if (em && isAllowedEmail(em)) {
          showDash(em.toLowerCase(), em.toLowerCase() === "contact@edvisa.in" ? "primary" : "staff");
        } else {
          showLogin();
        }
      });
    });
  });

  // View password toggles
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t) return;
    if (t.id === "toggle-login-pw") {
      var lp = document.getElementById("login-password");
      if (lp) {
        lp.type = lp.type === "password" ? "text" : "password";
        t.textContent = lp.type === "password" ? "View" : "Hide";
      }
    }
    if (t.classList && t.classList.contains("toggle-pw") && t.getAttribute("data-toggle")) {
      var inp = document.getElementById(t.getAttribute("data-toggle"));
      if (inp) {
        inp.type = inp.type === "password" ? "text" : "password";
        t.textContent = inp.type === "password" ? "View" : "Hide";
      }
    }
  });

  function updateStats() {
    var elR = document.getElementById("stat-reviews");
    var elJ = document.getElementById("stat-jobs");
    if (elR) elR.textContent = String(loadReviews().length);
    if (elJ) elJ.textContent = String(loadJobs().length);
  }

  // ---------- Image handling ----------
  // Images are compressed before being saved so editing an image never fills
  // browser localStorage and prevents the form from saving.
  function compressImageFile(file, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      if (!file) { resolve(""); return; }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("Could not read image.")); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error("Could not process image.")); };
        img.onload = function () {
          var side = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
          var scale = side > maxSide ? maxSide / side : 1;
          var w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
          var h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
          var canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext("2d");
          if (!ctx) { reject(new Error("Image processing is unavailable.")); return; }
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          var data = canvas.toDataURL("image/jpeg", quality);
          if (!data || data.length < 100) {
            reject(new Error("Could not create image preview."));
            return;
          }
          resolve(data);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ---------- Reviews ----------
  function renderReviews() {
    var tbody = document.getElementById("admin-reviews-body");
    if (!tbody) return;
    var list = loadReviews();
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="color:var(--muted)">No reviews yet.</td></tr>';
      return;
    }
    tbody.innerHTML = list.map(function (r, i) {
      var by = r.updatedBy || r.createdBy || "—";
      return '<tr><td>' + escapeHtml(r.name) + '<div style="font-size:0.7rem;color:var(--muted);margin-top:2px">Admin: ' + escapeHtml(by) + '</div></td><td>' + escapeHtml(r.services || "") + '</td><td>' + (r.rating || "—") + '/10</td><td><span class="badge">' + (r.hidden ? "Hidden" : "Visible") + '</span></td><td style="white-space:nowrap">' +
        '<button type="button" class="btn btn-outline" style="padding:0.25rem 0.5rem;font-size:0.75rem" data-rev-edit="' + i + '">Edit</button> ' +
        '<button type="button" class="btn btn-outline" style="padding:0.25rem 0.5rem;font-size:0.75rem" data-rev-hide="' + i + '">' + (r.hidden ? "Show" : "Hide") + '</button> ' +
        '<button type="button" class="btn btn-outline" style="padding:0.25rem 0.5rem;font-size:0.75rem;color:var(--slate)" data-rev-del="' + i + '">Delete</button></td></tr>';
    }).join("");
  }

  function resetReviewForm() {
    var form = document.getElementById("admin-review-form");
    if (form) form.reset();
    document.getElementById("review-edit-index").value = "";
    document.getElementById("review-form-title").textContent = "Add review (on behalf of client)";
    document.getElementById("review-submit-btn").textContent = "Publish Review";
    document.getElementById("review-cancel-edit").style.display = "none";
    reviewImageDataUrl = "";
    document.getElementById("admin-review-preview").innerHTML = "";
    var fi = document.getElementById("admin-review-image");
    if (fi) fi.value = "";
  }

  function fillReviewForm(i) {
    var list = loadReviews();
    var r = list[i];
    if (!r) return;
    var form = document.getElementById("admin-review-form");
    form.name.value = r.name || "";
    form.services.value = r.services || "";
    form.destination.value = r.destination || "";
    form.rating.value = String(r.rating || "");
    form.review.value = r.review || "";
    document.getElementById("review-edit-index").value = String(i);
    document.getElementById("review-form-title").textContent = "Edit review";
    document.getElementById("review-submit-btn").textContent = "Save changes";
    document.getElementById("review-cancel-edit").style.display = "";
    reviewImageDataUrl = r.image || "";
    var prev = document.getElementById("admin-review-preview");
    prev.innerHTML = "";
    if (reviewImageDataUrl) {
      prev.innerHTML = '<div class="upload-thumb"><img src="' + reviewImageDataUrl + '" alt=""/><button type="button" class="remove-img" id="rm-rev-img">×</button></div>';
    }
    document.querySelector('[data-tab="reviews"]').click();
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  var adminReviewForm = document.getElementById("admin-review-form");
  if (adminReviewForm) {
    adminReviewForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(adminReviewForm);
      var item = {
        name: String(fd.get("name") || "").trim(),
        services: String(fd.get("services") || ""),
        destination: String(fd.get("destination") || "").trim(),
        rating: parseInt(fd.get("rating"), 10) || 0,
        review: String(fd.get("review") || "").trim(),
        hidden: false,
        image: reviewImageDataUrl || ""
      };
      if (!item.name || !item.services || !item.rating || !item.review) { alert("Please fill required fields."); return; }
      var editIdx = fd.get("edit_index");
      var existing = (editIdx !== "" && editIdx != null) ? reviewCache[editIdx] : null;
      if (existing) item.hidden = !!existing.is_archived || !!existing.hidden;
      var btn=document.getElementById("review-submit-btn"); if(btn){btn.disabled=true;btn.textContent="Saving…";}
      saveReviewDb(item, existing && existing.id, function(ok){
        if(btn){btn.disabled=false;btn.textContent=existing?"Save changes":"Publish Review";}
        if(!ok)return;
        resetReviewForm(); renderReviews(); updateStats(); alert("Review saved.");
      });
    });
  }

  var reviewCancel = document.getElementById("review-cancel-edit");
  if (reviewCancel) reviewCancel.addEventListener("click", resetReviewForm);

  var adminRevImg = document.getElementById("admin-review-image");
  if (adminRevImg) {
    adminRevImg.addEventListener("change", async function () {
      var file = adminRevImg.files[0];
      var prev = document.getElementById("admin-review-preview");
      var submitBtn = document.getElementById("review-submit-btn");
      prev.innerHTML = "";
      reviewImageDataUrl = "";
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        alert("Image must be under 10 MB.");
        adminRevImg.value = "";
        return;
      }
      try {
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Processing image…"; }
        reviewImageDataUrl = await compressImageFile(file, 1400, 0.78);
        prev.innerHTML = '<div class="upload-thumb"><img src="' + reviewImageDataUrl + '" alt=""/><button type="button" class="remove-img" id="rm-rev-img">×</button></div>';
      } catch (err) {
        reviewImageDataUrl = "";
        adminRevImg.value = "";
        alert("The image could not be processed. Please choose another image.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = document.getElementById("review-edit-index").value ? "Save changes" : "Publish Review";
        }
      }
    });
  }

  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.id === "rm-rev-img") {
      reviewImageDataUrl = "";
      document.getElementById("admin-review-preview").innerHTML = "";
      var fi = document.getElementById("admin-review-image");
      if (fi) fi.value = "";
    }
    if (t.getAttribute("data-rev-edit") != null) fillReviewForm(+t.getAttribute("data-rev-edit"));
    if (t.getAttribute("data-rev-hide") != null) {
      var i = +t.getAttribute("data-rev-hide"); var r = reviewCache[i];
      if (r) {
        var item = {name:r.name,rating:r.rating,review:r.review,image:r.image_url || r.image || "",hidden:!r.is_archived && !r.hidden};
        saveReviewDb(item, r.id, function(ok){ if(ok){ renderReviews(); updateStats(); } });
      }
    }
    if (t.getAttribute("data-rev-del") != null) {
      if (!confirm("Delete this review?")) return;
      var r2 = reviewCache[+t.getAttribute("data-rev-del")];
      if (r2) window.edvisaSupabaseReady(function(sb){ sb.from("reviews").delete().eq("id",r2.id).then(function(res){ if(res.error){alert("This review could not be deleted.");return;} reviewCache.splice(+t.getAttribute("data-rev-del"),1); renderReviews(); updateStats(); }); });
    }
  });

  // ---------- Hiring ----------
  function renderJobs() {
    var tbody = document.getElementById("admin-jobs-body");
    if (!tbody) return;
    var list = loadJobs();
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="color:var(--muted)">No hiring posts yet.</td></tr>';
      return;
    }
    tbody.innerHTML = list.map(function (j, i) {
      var st = j.hidden ? "Hidden" : (j.status === "closed" ? "Closed" : "Open");
      var live = j.live ? ' <span class="badge badge-live">Live</span>' : "";
      var by = j.updatedBy || j.createdBy || "—";
      return '<tr><td>' + escapeHtml(j.title) + live + '<div style="font-size:0.7rem;color:var(--muted);margin-top:2px">Admin: ' + escapeHtml(by) + '</div></td><td>' + escapeHtml(j.country) + '</td><td>' + escapeHtml(j.type || "") + '</td><td><span class="badge">' + st + '</span></td><td style="white-space:nowrap">' +
        '<button type="button" class="btn btn-outline" style="padding:0.25rem 0.5rem;font-size:0.75rem" data-job-edit="' + i + '">Edit</button> ' +
        '<button type="button" class="btn btn-outline" style="padding:0.25rem 0.5rem;font-size:0.75rem" data-job-hide="' + i + '">' + (j.hidden ? "Show" : "Hide") + '</button> ' +
        '<button type="button" class="btn btn-outline" style="padding:0.25rem 0.5rem;font-size:0.75rem" data-job-status="' + i + '">' + (j.status === "closed" ? "Open" : "Close") + '</button> ' +
        '<button type="button" class="btn btn-outline" style="padding:0.25rem 0.5rem;font-size:0.75rem" data-job-live="' + i + '">' + (j.live ? "Unlive" : "Live") + '</button> ' +
        '<button type="button" class="btn btn-outline" style="padding:0.25rem 0.5rem;font-size:0.75rem;color:var(--slate)" data-job-del="' + i + '">Delete</button></td></tr>';
    }).join("");
  }

  function renderJobPreviews() {
    var prev = document.getElementById("job-images-preview");
    if (!prev) return;
    prev.innerHTML = jobImageDataUrls.map(function (src, i) {
      return '<div class="upload-thumb"><img src="' + src + '" alt=""/><button type="button" class="remove-img" data-rm-job-img="' + i + '">×</button></div>';
    }).join("");
  }

  function resetJobForm() {
    var form = document.getElementById("job-form");
    if (form) form.reset();
    document.getElementById("job-edit-index").value = "";
    document.getElementById("job-form-title").textContent = "Create hiring post";
    document.getElementById("job-submit-btn").textContent = "Save Hiring Post";
    document.getElementById("job-cancel-edit").style.display = "none";
    document.getElementById("job-live").checked = true;
    jobImageDataUrls = [];
    renderJobPreviews();
    var fi = document.getElementById("job-images");
    if (fi) fi.value = "";
  }

  function fillJobForm(i) {
    var list = loadJobs();
    var j = list[i];
    if (!j) return;
    var form = document.getElementById("job-form");
    form.country.value = j.country || "";
    form.title.value = j.title || "";
    form.city.value = j.city || "";
    form.type.value = j.type || "";
    form.salary.value = j.salary || "";
    form.interview.value = j.interview || "Yes";
    form.requirements.value = j.requirements || "";
    form.description.value = j.description || "";
    document.getElementById("job-live").checked = !!j.live;
    document.getElementById("job-edit-index").value = String(i);
    document.getElementById("job-form-title").textContent = "Edit hiring post";
    document.getElementById("job-submit-btn").textContent = "Save changes";
    document.getElementById("job-cancel-edit").style.display = "";
    jobImageDataUrls = (j.images && j.images.length) ? j.images.slice() : (j.image ? [j.image] : []);
    renderJobPreviews();
    document.querySelector('[data-tab="hiring"]').click();
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  var jobImagesInput = document.getElementById("job-images");
  if (jobImagesInput) {
    jobImagesInput.addEventListener("change", async function () {
      var files = Array.prototype.slice.call(jobImagesInput.files || []);
      var submitBtn = document.getElementById("job-submit-btn");
      jobImagesInput.value = "";
      if (!files.length) return;
      try {
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Processing images…"; }
        for (var fi = 0; fi < files.length; fi++) {
          var file = files[fi];
          if (file.size > 10 * 1024 * 1024) {
            alert(file.name + " must be under 10 MB.");
            continue;
          }
          var compressed = await compressImageFile(file, 1400, 0.78);
          if (compressed) jobImageDataUrls.push(compressed);
        }
        renderJobPreviews();
      } catch (err) {
        alert("One of the images could not be processed. Please try again.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = document.getElementById("job-edit-index").value ? "Save changes" : "Save Hiring Post";
        }
      }
    });
  }

  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.getAttribute("data-rm-job-img") != null) {
      jobImageDataUrls.splice(+t.getAttribute("data-rm-job-img"), 1);
      renderJobPreviews();
    }
    if (t.getAttribute("data-job-edit") != null) fillJobForm(+t.getAttribute("data-job-edit"));
    if (t.getAttribute("data-job-hide") != null) {
      var i = +t.getAttribute("data-job-hide"), j = jobCache[i];
      if (j) window.edvisaSupabaseReady(function(sb){ sb.from("hiring_posts").update({is_archived:!j.is_archived}).eq("id",j.id).then(function(res){ if(!res.error){j.is_archived=!j.is_archived;j.hidden=j.is_archived;renderJobs();} else alert("This hiring post could not be updated."); }); });
    }
    if (t.getAttribute("data-job-status") != null) {
      var i2 = +t.getAttribute("data-job-status"), j2 = jobCache[i2];
      if (j2) window.edvisaSupabaseReady(function(sb){ sb.from("hiring_posts").update({status:j2.status === "closed" ? "open" : "closed"}).eq("id",j2.id).then(function(res){ if(!res.error){j2.status=j2.status === "closed" ? "open" : "closed";renderJobs();} }); });
    }
    if (t.getAttribute("data-job-live") != null) {
      var i3 = +t.getAttribute("data-job-live"), j3 = jobCache[i3];
      if (j3) window.edvisaSupabaseReady(function(sb){ sb.from("hiring_posts").update({live:!j3.live}).eq("id",j3.id).then(function(res){ if(!res.error){j3.live=!j3.live;renderJobs();} }); });
    }
    if (t.getAttribute("data-job-del") != null) {
      if (!confirm("Delete this hiring post?")) return;
      var i4=+t.getAttribute("data-job-del"), j4=jobCache[i4];
      if(j4) window.edvisaSupabaseReady(function(sb){ sb.from("hiring_posts").delete().eq("id",j4.id).then(function(res){ if(res.error){alert("This hiring post could not be deleted.");return;} jobCache.splice(i4,1);renderJobs();updateStats(); }); });
    }
  });

  var jobForm = document.getElementById("job-form");
  if (jobForm) {
    jobForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(jobForm), images = jobImageDataUrls.slice();
      var post = {
        country:String(fd.get("country")||"").trim(), title:String(fd.get("title")||"").trim(), city:String(fd.get("city")||"").trim(), type:String(fd.get("type")||"").trim(), salary:String(fd.get("salary")||"").trim(), interview:String(fd.get("interview")||"Yes"), requirements:String(fd.get("requirements")||"").trim(), description:String(fd.get("description")||"").trim(), images:images, status:"open", live:document.getElementById("job-live").checked, hidden:false
      };
      if(!post.country||!post.title||!post.requirements||!post.description){alert("Please fill required fields.");return;}
      var editIdx=fd.get("edit_index"), existing=(editIdx!==""&&editIdx!=null)?jobCache[editIdx]:null;
      if(existing){ post.status=existing.status||"open"; post.hidden=!!existing.is_archived||!!existing.hidden; }
      var btn=document.getElementById("job-submit-btn");if(btn){btn.disabled=true;btn.textContent="Saving…";}
      saveJobDb(post, existing&&existing.id, function(ok){if(btn){btn.disabled=false;btn.textContent=existing?"Save changes":"Save Hiring Post";}if(!ok)return;resetJobForm();renderJobs();updateStats();alert("Hiring post saved. Visible on Work Opportunity → Overseas Careers.");});
    });
  }

  var jobClear = document.getElementById("job-clear-btn");
  if (jobClear) jobClear.addEventListener("click", resetJobForm);
  var jobCancel = document.getElementById("job-cancel-edit");
  if (jobCancel) jobCancel.addEventListener("click", resetJobForm);

  // ---------- Password change (primary admin only) ----------
  function updateCurPwRequirement() {
    var account = (document.getElementById("pw-account") || {}).value || "";
    var curWrap = document.getElementById("cur-pw");
    var group = document.getElementById("current-password-group");
    var label = curWrap && curWrap.closest(".form-group") ? curWrap.closest(".form-group").querySelector("label") : null;
    if (isPrimaryAdmin(account)) {
      if (group) group.style.display = "";
      if (label) label.innerHTML = 'Current Password <span class="req">*</span>';
      if (curWrap) curWrap.required = true;
    } else {
      if (group) group.style.display = "none";
      if (curWrap) { curWrap.required = false; curWrap.value = ""; }
    }
  }
  var pwAccount = document.getElementById("pw-account");
  if (pwAccount) pwAccount.addEventListener("change", updateCurPwRequirement);
  updateCurPwRequirement();

  var pwForm = document.getElementById("password-form");
  if (pwForm) {
    pwForm.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!isPrimaryAdmin(currentUser)) {
        alert("Only the Admin account can change passwords.");
        return;
      }
      var account = (document.getElementById("pw-account").value || "").toLowerCase();
      var cur = document.getElementById("cur-pw").value;
      var nw = document.getElementById("new-pw").value;
      var conf = document.getElementById("confirm-pw").value;
      var msg = document.getElementById("pw-msg");
      // The server validates the current password for the primary account.
      if (isPrimaryAdmin(account) && !cur) {
        msg.style.color = "var(--slate)";
        msg.textContent = "Current password is required to change the Admin account password.";
        return;
      }
      if (!nw || nw.length < 8) {
        msg.style.color = "var(--slate)";
        msg.textContent = "New password must be at least 8 characters.";
        return;
      }
      if (nw !== conf) {
        msg.style.color = "var(--slate)";
        msg.textContent = "New password and verify password do not match.";
        return;
      }
      msg.style.color = "var(--muted)";
      msg.textContent = "Updating password securely…";

      if (typeof window.edvisaSupabaseReady === "function") {
        window.edvisaSupabaseReady(function (sb) {
          if (!sb) return;
          sb.functions.invoke("admin-password", {
            body: { account: account, currentPassword: cur, newPassword: nw }
          }).then(function (res) {
            if (res.error) {
              msg.style.color = "var(--slate)";
              msg.textContent = "Could not update the password. Please try again.";
            } else if (res.data && res.data.error) {
              msg.style.color = "var(--slate)";
              msg.textContent = res.data.error;
            } else {
              msg.style.color = "var(--slate)";
              msg.textContent = "Password updated for " + account + ".";
              document.getElementById("cur-pw").value = "";
              document.getElementById("new-pw").value = "";
              document.getElementById("confirm-pw").value = "";
              updateCurPwRequirement();
            }
          });
        });
      }
    });
  }

})();
