const theme = document.getElementById("theme");
theme.addEventListener("change", function () {
  if (theme.value) document.documentElement.dataset.theme = theme.value;
  else delete document.documentElement.dataset.theme;
});

// Links to pages that don't exist
document
  .querySelectorAll('main a[href="sample.html"]:not([data-details])')
  .forEach(function (link) {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      wpToast("This link is a placeholder.", { kind: "info" });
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

// Simulate a failed retry.
const retryUpload = document.getElementById("retry-upload");
retryUpload.addEventListener("click", function () {
  wpBusy(retryUpload, function () {
    return new Promise(function (resolve, reject) {
      setTimeout(function () {
        reject(new Error("Couldn't upload Thelonious Monk.jpg."));
      }, 1200);
    });
  });
});

const grid = document.getElementById("photo-grid");
const table = document.getElementById("photo-table");
const search = document.getElementById("photo-q");
const venue = document.getElementById("photo-venue");
const pager = document.getElementById("photo-pager");
const [previousPage, nextPage] = pager.querySelectorAll("button");
const pageSize = 6;
let page = 1;

// Build the table from the same captions and source links as the grid.
const photos = Array.from(grid.children, function (tile) {
  const name = tile.querySelector(".wp-photo-label > span").textContent;
  const place = tile.querySelector(".photo-place").textContent;
  const meta = tile
    .querySelector(".wp-photo-meta")
    .textContent.trim()
    .replace(/\s+/g, " ");
  const row = table.querySelector("tbody").insertRow();
  const thumb = document.createElement("span");
  thumb.className = "wp-thumb wp-thumb-sm";
  const image = tile.querySelector("img").cloneNode();
  image.alt = "";
  thumb.append(image);
  row.insertCell().append(thumb);
  row.insertCell().textContent = name;
  row.insertCell().textContent = meta;
  const source = document.createElement("a");
  source.href = tile.querySelector("a").href;
  source.textContent = "Library of Congress";
  source.setAttribute("aria-label", "Library of Congress record for " + name);
  row.insertCell().append(source);
  const star = tile.querySelector(".wp-photo-toggle");
  star.addEventListener("click", function () {
    star.setAttribute(
      "aria-pressed",
      star.getAttribute("aria-pressed") !== "true",
    );
  });
  return { tile, row, name, place, text: (name + " " + meta).toLowerCase() };
});
const places = new Set(photos.map((photo) => photo.place));
for (const place of [...places].sort()) venue.add(new Option(place, place));

function showPhotos() {
  const query = search.value.trim().toLowerCase();
  const matches = photos.filter(function (photo) {
    const match =
      (!venue.value || venue.value === photo.place) &&
      photo.text.includes(query);
    photo.row.hidden = !match;
    return match;
  });
  const count = matches.length;
  const pages = Math.ceil(count / pageSize);
  const start = (page - 1) * pageSize;
  const visible = matches.slice(start, start + pageSize);
  grid.replaceChildren(...visible.map((photo) => photo.tile));
  table.hidden = !grid.hidden || !count;
  pager.hidden = grid.hidden || pages < 2;
  pager.querySelector(".wp-pager-info").textContent =
    "Page " + page + " of " + pages;
  previousPage.disabled = page === 1;
  nextPage.disabled = page >= pages;
  document.getElementById("photo-empty").hidden = count > 0;
  document.getElementById("photo-status").textContent =
    count + (count === 1 ? " photo" : " photos");
}

function filterPhotos() {
  page = 1;
  showPhotos();
}
search.addEventListener("input", filterPhotos);
venue.addEventListener("change", filterPhotos);
pager.addEventListener("click", function (event) {
  const button = event.target.closest("button");
  if (!button) return;
  page += button === previousPage ? -1 : 1;
  showPhotos();
  document.getElementById("photos-heading").focus();
});

const viewButtons = document.querySelectorAll("[data-view]");
viewButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    viewButtons.forEach(function (other) {
      other.setAttribute("aria-pressed", other === button);
    });
    grid.hidden = button.dataset.view !== grid.id;
    showPhotos();
  });
});
showPhotos();

const venueRows = document.querySelectorAll("#venue-list button");
const venueDetail = document.getElementById("venue-detail");
const showVenuePhotos = document.getElementById("show-venue-photos");

function selectVenue(button, matches) {
  venueRows.forEach(function (row) {
    row.setAttribute("aria-pressed", row === button);
  });
  venueDetail.querySelector("h3").textContent = button.dataset.venue;
  venueDetail.querySelector("p").textContent = button.dataset.description;
  document.getElementById("venue-count").textContent = matches.length;
  document.getElementById("venue-dates").textContent = button.dataset.dates;
  document.getElementById("venue-subjects").textContent = matches
    .map((photo) => photo.name)
    .join(", ");
  showVenuePhotos.value = button.dataset.venue;
}

venueRows.forEach(function (button) {
  const matches = photos.filter(
    (photo) => photo.place === button.dataset.venue,
  );
  button
    .querySelector(".wp-row-meta")
    .append(
      " · " + matches.length + (matches.length === 1 ? " photo" : " photos"),
    );
  if (button.getAttribute("aria-pressed") === "true") {
    selectVenue(button, matches);
  }
  button.addEventListener("click", function () {
    selectVenue(button, matches);
    venueDetail.scrollIntoView({ block: "nearest" });
  });
});

showVenuePhotos.addEventListener("click", function () {
  venue.value = showVenuePhotos.value;
  search.value = "";
  filterPhotos();
  const photosTab = document.querySelector('[aria-controls="photos"]');
  photosTab.click();
  photosTab.focus();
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

const reminderText = document.getElementById("reminder-text");
const reminderPhone = document.getElementById("reminder-phone");
function checkReminders() {
  reminderPhone.disabled = !reminderText.checked;
}
document.querySelectorAll('input[name="reminders"]').forEach(function (radio) {
  radio.addEventListener("change", checkReminders);
});

eventEmail.form.addEventListener("reset", function () {
  setTimeout(checkEmail);
  setTimeout(checkReminders);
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
