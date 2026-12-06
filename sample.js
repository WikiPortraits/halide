// Theme switch
const themeButtons = document.querySelectorAll("[data-set-theme]");
themeButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    const theme = button.dataset.setTheme;
    if (theme) document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
    themeButtons.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b === button));
    });
  });
});

// Links to pages that don't exist
document
  .querySelectorAll('main a[href="sample.html"]:not([data-details])')
  .forEach(function (link) {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      wpToast("This link is a placeholder.", "info");
    });
  });

// Stands in for a request
function showDone(button, message) {
  wpBusy(button, function () {
    return new Promise(function (resolve) {
      setTimeout(resolve, 1200);
    }).then(function () {
      wpToast(message);
    });
  });
}
document.querySelectorAll("button[data-done]").forEach(function (button) {
  button.addEventListener("click", function () {
    showDone(button, button.dataset.done);
  });
});
document.querySelectorAll("form[data-done]").forEach(function (form) {
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    showDone(e.submitter, form.dataset.done);
  });
});

// Failure fake uploads
const retryUpload = document.getElementById("retry-upload");
retryUpload.addEventListener("click", function () {
  wpBusy(retryUpload, function () {
    return new Promise(function (resolve, reject) {
      setTimeout(function () {
        reject(new Error("Couldn't upload Lady with an Ermine.jpg."));
      }, 1200);
    });
  });
});

// Dims the photos while reloading
const photoResults = document.getElementById("photo-results");
const photoStatus = document.getElementById("photo-status");
function reloadPhotos() {
  photoResults.setAttribute("aria-busy", "true");
  photoStatus.textContent = "Loading photos...";
  setTimeout(function () {
    photoResults.removeAttribute("aria-busy");
    photoStatus.textContent = "Photos loaded.";
  }, 800);
}

// Photo filters
const photoFilters = document.getElementById("photo-filters");
const filterBadge = document.getElementById("photo-filter-badge");
function applyFilters() {
  let inUse = 0;
  photoFilters.querySelectorAll(".wp-field").forEach(function (field) {
    const applied = field.querySelector("input, select").value !== "";
    field.classList.toggle("wp-field-applied", applied);
    if (applied) inUse++;
  });
  filterBadge.hidden = inUse === 0;
  filterBadge.firstElementChild.textContent = inUse;
  reloadPhotos();
}
photoFilters.addEventListener("submit", function (e) {
  e.preventDefault();
  applyFilters();
});
document
  .getElementById("photo-filters-clear")
  .addEventListener("click", function () {
    photoFilters.querySelectorAll("input, select").forEach(function (control) {
      control.value = "";
    });
    applyFilters();
  });

// Pager
const lastPage = 187;
let page = 1;
const [previousPage, nextPage] = document.querySelectorAll(
  "#photo-pager button",
);
function showPage(number) {
  page = number;
  document.querySelector("#photo-pager .wp-pager-info").textContent =
    "Page " + page + " of " + lastPage;
  previousPage.disabled = page === 1;
  nextPage.disabled = page === lastPage;
  document.getElementById("photos-heading").focus();
  reloadPhotos();
}
previousPage.addEventListener("click", function () {
  showPage(page - 1);
});
nextPage.addEventListener("click", function () {
  showPage(page + 1);
});

// Grid and table views
const viewButtons = document.querySelectorAll("[data-view]");
viewButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    viewButtons.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b === button));
      document.getElementById(b.dataset.view).hidden = b !== button;
    });
  });
});

// Star/select toggles and tag filters
document
  .querySelectorAll(".wp-photo-toggle, button.wp-tag")
  .forEach(function (button) {
    button.addEventListener("click", function () {
      const pressed = button.getAttribute("aria-pressed") === "true";
      button.setAttribute("aria-pressed", String(!pressed));
    });
  });

// Photographer rows
const photographerLinks = document.querySelectorAll("[data-details]");
photographerLinks.forEach(function (link) {
  link.addEventListener("click", function (e) {
    e.preventDefault();
    photographerLinks.forEach(function (l) {
      if (l === link) l.setAttribute("aria-current", "true");
      else l.removeAttribute("aria-current");
      document.getElementById(l.dataset.details).hidden = l !== link;
    });
  });
});

// Photographer search
const photographers = [
  {
    group: "Photographers",
    label: "Ansel Adams",
    meta: "San Francisco",
    description: "12 events",
  },
  { group: "Photographers", label: "Diane Arbus", meta: "New York" },
  {
    group: "Photographers",
    label: "Walker Evans",
    meta: "New York",
    description: "3 events",
  },
  { group: "Photographers", label: "Vivian Maier", meta: "Chicago" },
];
const photographerSearch = document.getElementById("photographer-search");
wpCombobox(photographerSearch, {
  sources: [
    async function (text) {
      const lower = text.toLowerCase();
      return photographers.filter(function (person) {
        return person.label.toLowerCase().includes(lower);
      });
    },
    async function (text) {
      return [{ label: 'Invite "' + text + '" by email', action: true }];
    },
  ],
  onPick: function (item) {
    photographerSearch.value = "";
    if (item.action) document.getElementById("invite-dialog").showModal();
    else wpToast("Invitation sent to " + item.label + ".");
  },
  emptyText: function (text) {
    return "No photographer named " + text;
  },
});

// Caption form
const captionForm = document.getElementById("caption-form");
captionForm
  .querySelector(".wp-field-head > .wp-link-button")
  .addEventListener("click", function () {
    const caption = document.getElementById("photo-caption");
    caption.value = caption.defaultValue;
  });
captionForm.querySelectorAll(".wp-tag-remove").forEach(function (button) {
  button.addEventListener("click", function () {
    button.closest("li").remove();
  });
});

// Settings
const eventEmail = document.getElementById("event-email");
function checkEmail() {
  const invalid = !eventEmail.validity.valid;
  eventEmail.setAttribute("aria-invalid", String(invalid));
  document.getElementById("event-email-error").hidden = !invalid;
}
eventEmail.addEventListener("input", checkEmail);
eventEmail.form.addEventListener("reset", function () {
  setTimeout(checkEmail);
});

// Dialogs
document.getElementById("invite-form").addEventListener("submit", function (e) {
  wpToast("Invitation sent.");
  e.target.reset();
});
document.getElementById("event-form").addEventListener("submit", function (e) {
  const chosen = new FormData(e.target).get("event");
  document.getElementById("photo-event-value").textContent = chosen;
});
