(function () {
  if (window.wpUiLoaded) return; // Prevent second copy
  window.wpUiLoaded = true;

  // For browsers without the scripting media query
  document.documentElement.classList.add("wp-js");

  function make(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const name in attrs) {
      const value = attrs[name];
      if (value === null || value === undefined || value === false) continue;
      el.setAttribute(name, value === true ? "" : value);
    }
    for (const child of children) {
      if (child !== null && child !== undefined && child !== false)
        el.append(child);
    }
    return el;
  }

  function arrowStep(key, el) {
    let step;
    if (key === "ArrowRight") step = 1;
    else if (key === "ArrowLeft") step = -1;
    else return 0;
    return getComputedStyle(el).direction === "rtl" ? -step : step;
  }

  // Returns element from a URL hash
  function hashTarget(hash) {
    try {
      return document.getElementById(decodeURIComponent(hash.slice(1)));
    } catch {
      return null;
    }
  }

  // Clicks on aria-disabled controls
  const disabledClicks = new WeakSet();
  document.addEventListener(
    "click",
    function (e) {
      if (e.target.closest('[aria-disabled="true"]')) disabledClicks.add(e);
    },
    true,
  );

  // Menu toggle
  function menuFor(button) {
    const id = button.getAttribute("aria-controls");
    const named = id && document.getElementById(id);
    return named || button.parentElement.querySelector(".wp-menu");
  }

  function setMenuOpen(button, open, returnFocus) {
    if (!menuFor(button)) return;
    button.setAttribute("aria-expanded", String(open));
    if (!open && returnFocus) button.focus();
  }

  function openMenuButton() {
    return document.querySelector('.wp-menu-toggle[aria-expanded="true"]');
  }

  document.addEventListener("click", function (e) {
    const button = e.target.closest(".wp-menu-toggle");
    if (button) {
      if (disabledClicks.has(e)) return;
      setMenuOpen(button, button.getAttribute("aria-expanded") !== "true");
      return;
    }
    const open = openMenuButton();
    if (!open) return;
    // Close on a tap outside or on a link
    const menu = menuFor(open);
    if (!menu || !menu.contains(e.target) || e.target.closest("a"))
      setMenuOpen(open, false);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    const open = openMenuButton();
    if (!open || e.target.closest("dialog")) return;
    const menu = menuFor(open);
    setMenuOpen(open, false, menu?.contains(document.activeElement));
  });

  // Marks this page's link in each menu unless the server did
  // Runs at load; call again after adding a header
  window.wpMarkCurrentPage = function () {
    const trimSlashes = function (p) {
      return p.replace(/\/+$/, "");
    };
    const pagePath = trimSlashes(location.pathname);
    const brand = document.querySelector(".wp-brand[href]");
    const homePath =
      brand?.origin === location.origin ? trimSlashes(brand.pathname) : "";
    document.querySelectorAll(".wp-menu").forEach(function (menu) {
      if (menu.querySelector("[aria-current]")) return;
      let current = null;
      let currentDepth = -1;
      menu.querySelectorAll("a[href]:not(.wp-button)").forEach(function (a) {
        if (
          a.origin !== location.origin ||
          a.getAttribute("href").startsWith("#")
        )
          return;
        if (a.search && a.search !== location.search) return;
        const linkPath = trimSlashes(a.pathname);
        // Match subpaths, except for the home link and links above it
        const containsHome = (homePath + "/").startsWith(linkPath + "/");
        const here =
          pagePath === linkPath ||
          (!containsHome && pagePath.startsWith(linkPath + "/"));
        const depth = linkPath.length + a.search.length;
        if (here && depth > currentDepth) {
          current = a;
          currentDepth = depth;
        }
      });
      if (current) current.setAttribute("aria-current", "page");
    });

    document.querySelectorAll(".wp-header").forEach(function (header) {
      const current = header.querySelector(
        '.wp-menu [aria-current]:not([aria-current="false"])',
      );
      if (current && header.scrollHeight > header.clientHeight)
        header.scrollTop = current.offsetTop - header.clientHeight / 2;
    });
  };

  // Dialogs
  // * data-wp-dialog="id" opens that dialog
  // * data-wp-dialog-close, .wp-dialog-close, or a backdrop click closes it
  // * data-wp-dialog-static on the dialog ignores backdrop clicks and Escape
  // * data-wp-dialog-static="backdrop" ignores backdrop clicks only
  // * data-wp-dialog-locked on the dialog keeps it open
  // * wp-dialog-before-close fires on the dialog before it closes
  //   preventDefault() keeps it open
  //   detail.trigger is "button", "backdrop", or "escape"

  // Fire wp-dialog-before-close unless the dialog is locked
  function mayClose(dialog, trigger) {
    if (dialog.hasAttribute("data-wp-dialog-locked")) return false;
    return dialog.dispatchEvent(
      new CustomEvent("wp-dialog-before-close", {
        bubbles: true,
        cancelable: true,
        detail: { trigger },
      }),
    );
  }

  // Keep the dialog open after a drag out of a field
  let pressedOn = null;
  document.addEventListener("pointerdown", function (e) {
    pressedOn = e.target;
  });
  document.addEventListener("click", function (e) {
    const opener = e.target.closest("[data-wp-dialog]");
    if (opener) {
      if (disabledClicks.has(e)) return;
      const dialog = document.getElementById(opener.dataset.wpDialog);
      if (dialog instanceof HTMLDialogElement && !dialog.open) {
        dialog.showModal();
        wpClamp(dialog);
      }
      return;
    }
    const closer = e.target.closest("[data-wp-dialog-close], .wp-dialog-close");
    if (closer) {
      const dialog = closer.closest("dialog");
      if (!dialog) return;
      if (!disabledClicks.has(e) && mayClose(dialog, "button")) {
        const submits =
          closer.type === "submit" && closer.form?.method === "dialog";
        dialog.close(submits ? closer.value : undefined);
      } else {
        // Stop a submit button in a method="dialog" form from closing it
        e.preventDefault();
      }
      return;
    }
    // Close on a click outside the dialog's box
    // Skip the second click of the double-click that opened it
    const dialog = e.target;
    if (
      dialog instanceof HTMLDialogElement &&
      dialog.classList.contains("wp-dialog") &&
      !dialog.hasAttribute("data-wp-dialog-static") &&
      pressedOn === dialog &&
      e.detail < 2
    ) {
      const box = dialog.getBoundingClientRect();
      const insideX = e.clientX >= box.left && e.clientX <= box.right;
      const insideY = e.clientY >= box.top && e.clientY <= box.bottom;
      if ((!insideX || !insideY) && mayClose(dialog, "backdrop"))
        dialog.close();
    }
  });

  // Ask if Escape may close the dialog
  function escapeMayClose(dialog) {
    const ignoresEscape =
      dialog.hasAttribute("data-wp-dialog-static") &&
      dialog.getAttribute("data-wp-dialog-static") !== "backdrop";
    return !ignoresEscape && mayClose(dialog, "escape");
  }

  // Dialogs closed by a repeated Escape
  let forcedClosed = [];
  // Dialogs pending close event
  const awaitingClose = new WeakSet();

  document.addEventListener(
    "cancel",
    function (e) {
      const dialog = e.target;
      if (!(dialog instanceof HTMLDialogElement)) return;
      if (e.cancelable) {
        if (!escapeMayClose(dialog)) e.preventDefault();
        return;
      }
      forcedClosed.push({ dialog, focused: document.activeElement });
      awaitingClose.add(dialog);
    },
    true,
  );

  // Reopen locked and force-closed dialogs
  document.addEventListener(
    "close",
    function (e) {
      const dialog = e.target;
      if (!(dialog instanceof HTMLDialogElement)) return;
      const forced = awaitingClose.delete(dialog);
      if (!forced && !dialog.hasAttribute("data-wp-dialog-locked")) return;
      // Hide close from the page
      e.stopImmediatePropagation();
      if (!forced) {
        dialog.showModal();
        return;
      }
      const closed = forcedClosed.reverse();
      forcedClosed = [];
      if (!closed.length) return;
      closed.forEach(function (entry) {
        entry.dialog.showModal();
        entry.focused.focus();
      });
      const top = closed.at(-1).dialog;
      if (escapeMayClose(top)) top.close();
    },
    true,
  );

  // Toasts
  // wpToast(message, options):
  // * message: text or a node
  // * options.kind: 'error', 'warning', 'info', or omitted
  // * options.link: { href, text, newTab }
  // Replaces an open toast with the same text and kind

  // Remember last focus outside the toasts
  let focusBeforeToasts = null;
  document.addEventListener("focusin", function (e) {
    if (!e.target.closest(".wp-toasts")) focusBeforeToasts = e.target;
  });

  // Returns the page's holder / add when there is none
  function pageToasts() {
    let holder = document.querySelector(".wp-toasts:not(dialog .wp-toasts)");
    if (!holder) {
      holder = make("div", { class: "wp-toasts", role: "status" });
      document.body.append(holder);
    }
    return holder;
  }

  // Returns the dialog's holder / add when there is none
  function dialogToasts(dialog) {
    let holder = dialog.querySelector(".wp-toasts");
    if (!holder) {
      holder = make("div", { class: "wp-toasts", role: "status" });
      dialog.append(holder);
    }
    return holder;
  }

  // Returns the focused modal's holder, or the page's
  function currentToasts() {
    const modal =
      document.activeElement.closest("dialog:modal") ||
      document.querySelector("dialog:modal");
    return modal ? dialogToasts(modal) : pageToasts();
  }

  // Empty a closing dialog's holder
  // Toasts with a link move to the holder in front
  document.addEventListener(
    "close",
    function (e) {
      if (!(e.target instanceof HTMLDialogElement)) return;
      const holder = e.target.querySelector(".wp-toasts");
      if (!holder) return;
      const isConfirm = e.target.matches(".wp-dialog-confirm");
      const kept = [...holder.children].filter(function (toast) {
        return isConfirm || toast.querySelector("a");
      });
      holder.replaceChildren();
      currentToasts().append(...kept);
    },
    true,
  );

  window.wpToast = function (message, options) {
    const holder = currentToasts();
    const kind = options?.kind;
    const link = options?.link;
    const closeButton = make(
      "button",
      { class: "wp-toast-close", type: "button", "aria-label": "Dismiss" },
      "×",
    );
    const toast = make(
      "div",
      { class: "wp-toast" + (kind ? " wp-toast-" + kind : "") },
      make(
        "span",
        {},
        message,
        link && " ",
        link &&
          make(
            "a",
            {
              href: link.href,
              target: link.newTab && "_blank",
              rel: link.newTab && "noopener",
              class: link.newTab && "wp-new-tab",
            },
            link.text,
          ),
      ),
      closeButton,
    );
    closeButton.addEventListener("click", function () {
      const next = toast.nextElementSibling || toast.previousElementSibling;
      const hadFocus = toast.contains(document.activeElement);
      toast.remove();
      if (!hadFocus) return;
      if (next) next.querySelector(".wp-toast-close").focus();
      else if (focusBeforeToasts) focusBeforeToasts.focus();
    });

    const duplicate = [...holder.children].find(function (open) {
      return (
        open.className === toast.className &&
        open.textContent === toast.textContent
      );
    });
    const duplicateHadFocus = duplicate?.contains(document.activeElement);
    if (duplicate) duplicate.remove();
    holder.append(toast);
    if (duplicateHadFocus) closeButton.focus();

    if (kind === "error" || toast.querySelector("a")) return;
    let timer;
    let hovered = false;
    let focused = false;
    const restart = function () {
      clearTimeout(timer);
      if (hovered || focused) return;
      timer = setTimeout(function () {
        toast.remove();
      }, 4000);
    };
    restart();
    toast.addEventListener("mouseenter", function () {
      hovered = true;
      restart();
    });
    toast.addEventListener("mouseleave", function () {
      hovered = false;
      restart();
    });
    toast.addEventListener("focusin", function () {
      focused = true;
      restart();
    });
    toast.addEventListener("focusout", function (e) {
      focused = toast.contains(e.relatedTarget);
      restart();
    });
  };

  // Confirm dialog
  // wpConfirm({ title, body, confirmLabel, cancelLabel, danger, buttonClass })
  // resolves true on confirm
  // <html data-wp-confirm-button-class="..."> sets the default buttonClass
  // Queues behind any open question
  let confirmParts = null;
  let confirmQueue = Promise.resolve();

  function confirmDialogParts() {
    // Rebuild if a page swap detached the old dialog
    if (confirmParts && confirmParts.dialog.isConnected) return confirmParts;
    const title = make("h2", { id: "wp-confirm-title" });
    const bodyText = make("p", { id: "wp-confirm-body" });
    const body = make("div", { class: "wp-dialog-body" }, bodyText);
    const cancel = make("button", {
      class: "wp-button",
      type: "submit",
      value: "cancel",
    });
    const confirm = make("button", { type: "submit", value: "confirm" });
    // Escape and a click outside answer no
    const dialog = make(
      "dialog",
      {
        class: "wp-dialog wp-dialog-confirm",
        role: "alertdialog",
        "aria-labelledby": "wp-confirm-title",
        "aria-describedby": "wp-confirm-body",
      },
      make(
        "form",
        { method: "dialog" },
        make("div", { class: "wp-dialog-head" }, title),
        body,
        make("div", { class: "wp-dialog-foot" }, cancel, confirm),
      ),
      make("div", { class: "wp-toasts", role: "status" }),
    );
    document.body.append(dialog);
    confirmParts = { dialog, title, body, bodyText, cancel, confirm };
    return confirmParts;
  }

  function askConfirm(options) {
    const { dialog, title, body, bodyText, cancel, confirm } =
      confirmDialogParts();
    title.textContent = options.title;
    bodyText.textContent = options.body || "";
    body.hidden = !options.body;
    cancel.textContent = options.cancelLabel || "Cancel";
    confirm.textContent = options.confirmLabel || "OK";
    let variant =
      options.buttonClass ||
      document.documentElement.dataset.wpConfirmButtonClass ||
      "wp-button-brand";
    if (options.danger) variant = "wp-button-danger";
    confirm.className = "wp-button " + variant;
    dialog.returnValue = "";
    dialog.showModal();
    return new Promise(function (resolve) {
      dialog.addEventListener(
        "close",
        function () {
          resolve(dialog.returnValue === "confirm");
        },
        { once: true },
      );
    });
  }

  window.wpConfirm = function (options) {
    const answer = confirmQueue.then(function () {
      return askConfirm(options);
    });
    // Keep the queue going after a question fails to open
    confirmQueue = answer.catch(function () {});
    return answer;
  };

  // data-wp-confirm="Question?" on a button or link asks first
  // Run in capture phase, before the element's own handlers
  document.addEventListener(
    "click",
    function (e) {
      const el = e.target.closest("[data-wp-confirm]");
      if (!el) return;
      if (disabledClicks.has(e)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if ("wpConfirmed" in el.dataset) return;
      // Let modified link clicks open a new tab
      if (el.matches("a") && (e.metaKey || e.ctrlKey || e.shiftKey)) return;
      if (
        el.form &&
        el.type === "submit" &&
        !el.formNoValidate &&
        !el.form.noValidate &&
        !el.form.checkValidity()
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      wpConfirm({
        title: el.dataset.wpConfirm,
        body: el.dataset.wpConfirmBody,
        confirmLabel: el.dataset.wpConfirmLabel,
        cancelLabel: el.dataset.wpConfirmCancelLabel,
        danger: el.hasAttribute("data-wp-confirm-danger"),
        buttonClass: el.dataset.wpConfirmButtonClass,
      }).then(function (confirmed) {
        if (!confirmed) return;
        el.dataset.wpConfirmed = "";
        el.click();
        delete el.dataset.wpConfirmed;
      });
    },
    true,
  );

  // Dismissible notice
  // data-wp-notice-keep on the notice hides it, to show again later
  document.addEventListener("click", function (e) {
    const button = e.target.closest(".wp-notice-close");
    if (!button || disabledClicks.has(e)) return;
    const notice = button.closest(".wp-notice");
    const hadFocus = notice.contains(document.activeElement);
    const following = [
      ...document.querySelectorAll(
        'a[href], button, input, select, summary, textarea, [tabindex]:not([tabindex="-1"])',
      ),
    ].filter(function (el) {
      return (
        !notice.contains(el) &&
        notice.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING
      );
    });
    if (notice.hasAttribute("data-wp-notice-keep")) notice.hidden = true;
    else notice.remove();
    if (!hadFocus) return;
    // Try each following control until one takes focus
    for (const el of following) {
      el.focus();
      if (document.activeElement === el) break;
    }
  });

  // Busy button
  // wpBusy(button, task) shows a spinner until task's promise settles
  // Ignores repeat calls
  // Errors show as toasts
  window.wpBusy = function (button, task) {
    if (button.getAttribute("aria-busy") === "true") return Promise.resolve();
    button.setAttribute("aria-busy", "true");
    button.setAttribute("aria-disabled", "true");
    return Promise.resolve()
      .then(task)
      .catch(function (err) {
        // fetch rejects with a TypeError when the network fails
        const message = err instanceof TypeError ? "" : err?.message;
        wpToast(message || "Couldn't finish. Try again.", { kind: "error" });
      })
      .finally(function () {
        button.removeAttribute("aria-busy");
        button.removeAttribute("aria-disabled");
      });
  };

  // Copy button
  // data-wp-copy="id" copies that element's text or field value
  // data-wp-copy-text="text" copies the text in the attribute
  function copyWithTemporaryField(text, button) {
    const field = make(
      "textarea",
      { class: "wp-visually-hidden", readonly: true },
      text,
    );
    button.after(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    button.focus();
    return copied;
  }

  document.addEventListener("click", function (e) {
    const button = e.target.closest("[data-wp-copy], [data-wp-copy-text]");
    if (!button || disabledClicks.has(e)) return;
    let text = button.dataset.wpCopyText;
    let target = null;
    let isField = false;
    if (text === undefined) {
      target = document.getElementById(button.dataset.wpCopy.replace(/^#/, ""));
      if (!target) return;
      isField =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement;
      text = isField ? target.value : target.textContent;
    }
    const clipboard = navigator.clipboard
      ? navigator.clipboard.writeText(text)
      : Promise.reject();
    clipboard.then(
      function () {
        wpToast("Copied.");
      },
      function () {
        if (!target) {
          if (copyWithTemporaryField(text, button)) wpToast("Copied.");
          else wpToast("Couldn't copy.", { kind: "error" });
          return;
        }
        if (isField) {
          target.select();
        } else {
          const range = document.createRange();
          range.selectNodeContents(target);
          const selection = getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
        }
        if (document.execCommand("copy")) {
          if (isField) button.focus(); // take focus back from the field
          wpToast("Copied.");
          return;
        }
        wpToast(
          "Couldn't copy. The text is selected, so you can copy it yourself.",
          { kind: "error" },
        );
      },
    );
  });

  // Disclosure button
  // data-wp-toggle="id" shows or hides that element
  // A .wp-details-toggle hides it with hidden="until-found"
  // Fires wp-toggle on the element, with detail.open and detail.button
  function setToggled(button, target, open) {
    if (open) target.hidden = false;
    else if (button.matches(".wp-details-toggle"))
      target.hidden = "until-found";
    else target.hidden = true;
    document
      .querySelectorAll('[data-wp-toggle="' + CSS.escape(target.id) + '"]')
      .forEach(function (other) {
        other.setAttribute("aria-expanded", String(open));
      });
    if (open) wpClamp(target);
    target.dispatchEvent(
      new CustomEvent("wp-toggle", {
        bubbles: true,
        detail: { open, button },
      }),
    );
  }

  document.addEventListener("click", function (e) {
    const button = e.target.closest("[data-wp-toggle]");
    if (!button || disabledClicks.has(e)) return;
    const target = document.getElementById(button.dataset.wpToggle);
    if (!target) return;
    // Count hidden="until-found" as hidden
    setToggled(button, target, Boolean(target.hidden));
  });

  // Open the element when find-in-page finds a match in it
  document.addEventListener("beforematch", function (e) {
    const button = document.querySelector(
      '[data-wp-toggle="' + CSS.escape(e.target.id) + '"]',
    );
    if (button) setToggled(button, e.target, true);
  });

  // Password reveal
  // data-wp-reveal="id" on a button shows or hides that password field
  function setRevealed(button, input, shown) {
    input.type = shown ? "text" : "password";
    button.textContent = shown ? "Hide" : "Show";
  }

  document.addEventListener("click", function (e) {
    const button = e.target.closest("[data-wp-reveal]");
    if (!button || disabledClicks.has(e)) return;
    const input = document.getElementById(button.dataset.wpReveal);
    if (input) setRevealed(button, input, input.type === "password");
  });

  // Hide the password on submit, so browsers don't save it as text
  document.addEventListener("submit", function (e) {
    document.querySelectorAll("[data-wp-reveal]").forEach(function (button) {
      const input = document.getElementById(button.dataset.wpReveal);
      if (input?.form === e.target && input.type === "text")
        setRevealed(button, input, false);
    });
  });

  // Clear button in a field
  // Skips clicks that the page's own handler prevented
  document.addEventListener("click", function (e) {
    const button = e.target.closest(".wp-input-clear");
    if (!button || e.defaultPrevented || disabledClicks.has(e)) return;
    const input = button
      .closest(".wp-input-wrapper")
      .querySelector('input:not([type="hidden"])');
    input.value = "";
    // Tell listeners, such as a combobox, that the text changed
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  });

  // Field error
  // wpFieldError(control, message) shows an error in the control's .wp-field
  // Empty message clears the error
  let fieldErrorCount = 0;
  window.wpFieldError = function (control, message) {
    if (message) control.setAttribute("aria-invalid", "true");
    else control.removeAttribute("aria-invalid");

    const field = control.closest(".wp-field");
    let error = field.querySelector(":scope > .wp-field-error");
    if (!error) {
      if (!message) return;
      error = make("span", { class: "wp-field-error" });
      field.append(error);
    }
    if (!error.id) {
      fieldErrorCount += 1;
      error.id = "wp-field-error-" + fieldErrorCount;
    }

    // Keep other descriptions, such as a hint
    const described = control.getAttribute("aria-describedby") || "";
    const ids = described.split(/\s+/).filter(function (id) {
      return id && id !== error.id;
    });
    if (message) ids.push(error.id);
    if (ids.length) control.setAttribute("aria-describedby", ids.join(" "));
    else control.removeAttribute("aria-describedby");

    // Keep an error that another control still shows
    const shown = '[aria-describedby~="' + CSS.escape(error.id) + '"]';
    if (!message && field.querySelector(shown)) return;
    error.textContent = message || "";
    error.hidden = !message;
  };

  // Tag input
  // A click on the box's empty space focuses its input
  document.addEventListener("click", function (e) {
    if (e.target.matches(".wp-tag-input"))
      e.target.querySelector("input").focus();
  });

  // wpTagInput(input, options) adds and removes tags in a .wp-tag-input
  // Starts with the tags in its .wp-tags list
  // Returns { add, commit, get, set }, the same object on repeat calls
  // - add(text): adds a tag
  // - commit(): adds the typed text
  // - get(): returns the tags
  // - set(tags): replaces the tags
  // options:
  // - clean(text): returns the tag to add, or nothing to skip it
  // - onChange(tags): the user added or removed a tag
  const tagInputs = new WeakMap();
  window.wpTagInput = function (input, options = {}) {
    if (tagInputs.has(input)) return tagInputs.get(input);
    const list = input.parentElement.querySelector(".wp-tags");
    const status = make("div", { class: "wp-visually-hidden", role: "status" });
    input.after(status);
    let tags = [...list.children].map(function (row) {
      return row.firstChild.textContent.trim();
    });

    function tagRow(tag) {
      return make(
        "li",
        { class: "wp-tag" },
        tag,
        make(
          "button",
          {
            type: "button",
            class: "wp-tag-remove",
            "aria-label": "Remove " + tag,
          },
          "×",
        ),
      );
    }

    function get() {
      return [...tags];
    }

    function set(next) {
      tags = [...next];
      list.replaceChildren(...tags.map(tagRow));
    }

    function add(text) {
      const typed = text.trim();
      if (!typed) return;
      const tag = options.clean ? options.clean(typed) : typed;
      if (!tag) return;
      combos.get(input)?.close();
      if (tags.includes(tag)) {
        status.textContent = tag + " is already added.";
        return;
      }
      input.value = "";
      tags.push(tag);
      list.append(tagRow(tag));
      status.textContent = tag + " added.";
      if (options.onChange) options.onChange(get());
    }

    function commit() {
      add(input.value);
    }

    input.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" || e.isComposing || e.keyCode === 229) return;
      // Leave Enter to the combobox
      if (e.defaultPrevented || input.hasAttribute("aria-activedescendant"))
        return;
      e.preventDefault();
      add(input.value);
    });

    list.addEventListener("click", function (e) {
      const button = e.target.closest(".wp-tag-remove");
      if (!button || disabledClicks.has(e)) return;
      const row = button.closest(".wp-tag");
      const index = [...list.children].indexOf(row);
      const hadFocus = document.activeElement === button;
      const removed = tags.splice(index, 1)[0];
      row.remove();
      status.textContent = removed + " removed.";
      if (hadFocus) {
        // Move focus to a neighboring tag, or the input
        const neighbor = list.children[index] || list.children[index - 1];
        if (neighbor) neighbor.querySelector(".wp-tag-remove").focus();
        else input.focus();
      }
      if (options.onChange) options.onChange(get());
    });

    const tagInput = { add, commit, get, set };
    tagInputs.set(input, tagInput);
    return tagInput;
  };

  // Clamped text
  // .wp-clamp[data-wp-clamp] gets a Read more button when its text is cut
  // wpClamp(root) checks text added later
  const clampButtons = new WeakMap();

  // Measure every clamp first so layout runs once
  function checkClamps(clamps) {
    // Skip open clamps and ones with a focused link
    const checked = clamps.filter(function (el) {
      return (
        !el.classList.contains("wp-open") && !el.querySelector(":focus-visible")
      );
    });
    const fits = checked.map(function (el) {
      return el.scrollHeight <= el.clientHeight + 2;
    });
    checked.forEach(function (el, i) {
      clampButtons.get(el).hidden = fits[i];
    });
  }

  const clampObserver = new ResizeObserver(function (entries) {
    checkClamps(
      entries.map(function (entry) {
        return entry.target;
      }),
    );
  });

  window.wpClamp = function (root) {
    const scope = root || document;
    const clamps = [...scope.querySelectorAll(".wp-clamp[data-wp-clamp]")];
    if (root && root.matches(".wp-clamp[data-wp-clamp]")) clamps.push(root);
    const shown = clamps.filter(function (el) {
      return el.getClientRects().length;
    });
    shown.forEach(function (el) {
      delete el.dataset.wpClamp;
      const button = make(
        "button",
        { class: "wp-link-button", type: "button", "aria-expanded": "false" },
        "Read more",
      );
      button.addEventListener("click", function () {
        const open = el.classList.toggle("wp-open");
        button.textContent = open ? "Read less" : "Read more";
        button.setAttribute("aria-expanded", String(open));
      });
      el.after(button);
      clampButtons.set(el, button);
    });
    checkClamps(shown);
    shown.forEach(function (el) {
      clampObserver.observe(el);
    });
  };

  // Check the clamped text in a <details> when it opens
  document.addEventListener(
    "toggle",
    function (e) {
      if (e.target instanceof HTMLDetailsElement && e.target.open)
        wpClamp(e.target);
    },
    true,
  );

  // Avatars
  // <img data-wp-initials="ML"> in .wp-avatar falls back to initials
  function showInitials(img) {
    const attrs = img.alt
      ? { role: "img", "aria-label": img.alt }
      : { "aria-hidden": "true" };
    img.replaceWith(make("span", attrs, img.dataset.wpInitials));
  }
  document.addEventListener(
    "error",
    function (e) {
      if (e.target instanceof HTMLImageElement && e.target.dataset.wpInitials)
        showInitials(e.target);
    },
    true,
  );

  // Marquee
  // .wp-marquee[data-wp-marquee] scrolls its list in a loop
  // wpMarquee(marquee) sets up one added later
  const marquees = new WeakSet();
  window.wpMarquee = function (marquee) {
    if (marquees.has(marquee)) return;
    marquees.add(marquee);
    const list = marquee.querySelector("ul");
    const button = make(
      "button",
      { class: "wp-marquee-toggle", type: "button" },
      "Pause animation",
    );
    const view = make("div", { class: "wp-marquee-view" });
    list.before(button, view);
    view.append(list);

    // Hide copies from the tab order and screen readers
    const copy = list.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    copy.querySelectorAll("a").forEach(function (link) {
      link.tabIndex = -1;
    });

    // From the list's width:
    // * set the width that the scroll time comes from
    // * add copies until one list more than fills the view
    function fillLoop() {
      const width = list.offsetWidth;
      if (!width) return;
      marquee.style.setProperty("--wp-marquee-width", width);
      const lists = Math.ceil(view.clientWidth / width) + 1;
      while (view.children.length < lists) view.append(copy.cloneNode(true));
    }
    const observer = new ResizeObserver(fillLoop);
    observer.observe(view);
    observer.observe(list);

    button.addEventListener("click", function () {
      const paused = marquee.classList.toggle("wp-paused");
      button.textContent = paused ? "Play animation" : "Pause animation";
    });

    // Scroll to the focused link once the marquee stops at its start
    view.addEventListener("focusin", function (e) {
      if (e.target.matches(":focus-visible"))
        e.target.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
    view.addEventListener("focusout", function (e) {
      if (!view.contains(e.relatedTarget)) view.scrollLeft = 0;
    });
  };

  // Tabs
  // wpTabs(list) returns { select }, the same object on repeat calls
  // list is a role="tablist" of role="tab" buttons with aria-controls
  // data-wp-tabs="hash" keeps the chosen panel's id in the URL hash
  const tabsByList = new WeakMap();
  window.wpTabs = function (list) {
    if (tabsByList.has(list)) return tabsByList.get(list);
    const panelOf = function (tab) {
      return document.getElementById(tab.getAttribute("aria-controls"));
    };
    const tabs = [...list.querySelectorAll('[role="tab"]')].filter(panelOf);
    if (!tabs.length) return null;
    tabs.forEach(function (tab) {
      const panel = panelOf(tab);
      if (!tab.id) tab.id = panel.id + "-tab";
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", tab.id);
    });
    const useHash = list.dataset.wpTabs === "hash";
    const defaultTab =
      tabs.find(function (tab) {
        return tab.getAttribute("aria-selected") === "true";
      }) || tabs[0];

    function select(chosen, focus) {
      tabs.forEach(function (tab) {
        const on = tab === chosen;
        tab.setAttribute("aria-selected", String(on));
        tab.tabIndex = on ? 0 : -1;
        panelOf(tab).hidden = !on;
      });
      const panel = panelOf(chosen);
      wpClamp(panel);
      if (focus) chosen.focus();
      const row = list.getBoundingClientRect();
      const box = chosen.getBoundingClientRect();
      if (box.left < row.left) list.scrollLeft -= row.left - box.left;
      else if (box.right > row.right) list.scrollLeft += box.right - row.right;
      list.dispatchEvent(
        new CustomEvent("wp-tab", {
          bubbles: true,
          detail: { tab: chosen, panel },
        }),
      );
    }

    function setHash(tab) {
      if (!useHash) return;
      const url = new URL(location.href);
      url.hash = tab === defaultTab ? "" : panelOf(tab).id;
      history.replaceState(history.state, "", url);
    }

    // Open the panel that holds the hash target
    function openFromHash(focus) {
      const target = hashTarget(location.hash);
      if (!target) return false;
      const tab = tabs.find(function (t) {
        return panelOf(t).contains(target);
      });
      if (!tab) return false;
      const namesPanel = target === panelOf(tab);
      select(tab, focus && namesPanel);
      if (!namesPanel) target.scrollIntoView();
      return true;
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        select(tab);
        setHash(tab);
      });
      tab.addEventListener("keydown", function (e) {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const step = arrowStep(e.key, list);
        const enabled = tabs.filter(function (t) {
          return !t.disabled;
        });
        const count = enabled.length;
        let next;
        if (step) next = enabled[(enabled.indexOf(tab) + step + count) % count];
        else if (e.key === "Home") next = enabled[0];
        else if (e.key === "End") next = enabled[count - 1];
        else return;
        e.preventDefault();
        select(next, true);
        setHash(next);
      });
    });

    if (useHash) {
      addEventListener("hashchange", function () {
        if (openFromHash(true)) return;
        if (!location.hash) select(defaultTab);
      });
    }

    const openedFromHash = useHash && openFromHash(false);
    if (!openedFromHash) select(defaultTab);

    const api = {
      select: function (panelId) {
        const tab = tabs.find(function (t) {
          return t.getAttribute("aria-controls") === panelId;
        });
        if (!tab) return;
        select(tab);
        setHash(tab);
      },
    };
    tabsByList.set(list, api);
    return api;
  };

  // Table of contents
  // wpToc(nav) follows the nav's links to IDs on the page (href="#id")
  const tocs = new WeakSet();
  window.wpToc = function (nav) {
    if (tocs.has(nav)) return;
    const targetOf = function (link) {
      return hashTarget(link.hash);
    };
    const links = [...nav.querySelectorAll('a[href^="#"]')].filter(targetOf);
    if (!links.length) return;
    tocs.add(nav);
    let marked = null;

    function isShown(link) {
      return targetOf(link).getClientRects().length > 0;
    }

    function topOf(link) {
      return targetOf(link).getBoundingClientRect().top;
    }

    function mark(current) {
      if (current === marked) return;
      marked = current;
      links.forEach(function (link) {
        if (link === current) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
      // Keep the link in view in a nav that scrolls
      const box = nav.getBoundingClientRect();
      const row = current.getBoundingClientRect();
      if (row.top < box.top) nav.scrollTop -= box.top - row.top;
      else if (row.bottom > box.bottom)
        nav.scrollTop += row.bottom - box.bottom;
    }

    // Current section is the last one whose top has passed the line.
    // Section named in URL wins if it's past the line and its top is
    // on-screen.
    // If the page can't scroll, it's the one named in URL, or the first.
    function update() {
      const shown = links.filter(isShown);
      if (!shown.length) return;
      const isNamed = function (link) {
        return link.hash === location.hash;
      };
      const maxScroll = document.documentElement.scrollHeight - innerHeight;
      if (maxScroll <= 2) {
        mark(shown.find(isNamed) || shown[0]);
        return;
      }

      const atFoot = scrollY >= maxScroll - 2;
      const line = atFoot ? innerHeight : innerHeight / 3;

      const passed = shown.filter(function (link) {
        return topOf(link) <= line;
      });
      const named = passed.find(function (link) {
        return isNamed(link) && topOf(link) > -1;
      });
      mark(named || passed.at(-1) || shown[0]);
    }

    function sync() {
      links.forEach(function (link) {
        link.parentElement.hidden = !isShown(link);
      });
      update();
    }

    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    addEventListener("hashchange", update);
    // Runs when the page shows or hides a section
    const observer = new ResizeObserver(sync);
    links.forEach(function (link) {
      observer.observe(targetOf(link));
    });
    sync();
  };

  // Tables
  // Keep the full focus ring visible in a scrolling table
  document.addEventListener("focusin", function (e) {
    const table = e.target.closest(".wp-table-scroll");
    if (!table || table === e.target || !e.target.matches(":focus-visible"))
      return;
    if (table.scrollWidth > table.clientWidth) {
      e.target.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  });

  // Take a .wp-table-scroll that fits out of the tab order
  document.addEventListener(
    "keydown",
    function (e) {
      if (e.key !== "Tab") return;
      document
        .querySelectorAll(".wp-table-scroll[tabindex]")
        .forEach(function (wrapper) {
          const overflows = wrapper.scrollWidth > wrapper.clientWidth;
          wrapper.tabIndex = overflows ? 0 : -1;
        });
    },
    true,
  );

  // wpSortable(table) adds a sort button to each th[data-wp-sort]
  // Compares text (or numbers with data-wp-sort="number")
  // A cell's data-wp-sort-value stands in for its text
  // A tr[data-wp-detail] stays under the row before it
  // A second call leaves the table as it is
  window.wpSortable = function (table) {
    const headRow = table.tHead?.rows[0];
    if (!headRow) return;
    const collator = new Intl.Collator(undefined, {
      numeric: true,
      sensitivity: "base",
    });
    let column = 0;
    [...headRow.cells].forEach(function (th) {
      const index = column;
      column += th.colSpan;
      if (
        !th.hasAttribute("data-wp-sort") ||
        th.querySelector(".wp-table-sort")
      )
        return;
      const asNumber = th.dataset.wpSort === "number";
      const button = make("button", { class: "wp-table-sort", type: "button" });
      while (th.firstChild) button.append(th.firstChild);
      th.append(button);

      const valueOf = function (row) {
        let end = 0;
        const cell = [...row.cells].find(function (c) {
          end += c.colSpan;
          return end > index;
        });
        if (!cell) return "";
        const raw =
          cell.dataset.wpSortValue !== undefined
            ? cell.dataset.wpSortValue
            : cell.textContent.trim();
        if (!asNumber) return raw;
        const plain = raw.replace(/,/g, "").replace("\u2212", "-");
        const start = plain.search(/-?\.?\d/);
        return start < 0 ? 0 : parseFloat(plain.slice(start));
      };

      button.addEventListener("click", function () {
        const ascending = th.getAttribute("aria-sort") !== "ascending";
        [...headRow.cells].forEach(function (cell) {
          cell.removeAttribute("aria-sort");
        });
        th.setAttribute("aria-sort", ascending ? "ascending" : "descending");
        for (const body of table.tBodies) {
          const keyed = [];
          for (const row of body.rows) {
            const parent = keyed[keyed.length - 1];
            if (parent && row.hasAttribute("data-wp-detail")) {
              parent.rows.push(row);
            } else {
              keyed.push({ rows: [row], key: valueOf(row) });
            }
          }
          keyed.sort(function (a, b) {
            const order = asNumber
              ? a.key - b.key
              : collator.compare(a.key, b.key);
            return ascending ? order : -order;
          });
          body.append(
            ...keyed.flatMap(function (entry) {
              return entry.rows;
            }),
          );
        }
      });
    });
  };

  // Lightbox
  // a[data-wp-lightbox="group"] opens a dialog that steps through the group
  // Link attributes:
  // * href: fallback without the script
  // * data-wp-lightbox-large: image to show, href by default. The caption
  //   then ends with a "View on" link to href, unless both are the same address
  // * data-wp-lightbox-caption: overrides the tile's caption or label
  // A tile's .wp-photo-toggle gets a copy that clicks the original
  let lightbox = null;
  let lightboxLinks = [];
  let lightboxIndex = -1;
  let tileToggle = null;

  function copyTileToggle(toggle) {
    toggle.replaceChildren(...tileToggle.cloneNode(true).childNodes);
    const copied = [
      "aria-label",
      "aria-pressed",
      "disabled",
      "hidden",
      "title",
    ];
    for (const name of copied) {
      if (tileToggle.hasAttribute(name)) {
        toggle.setAttribute(name, tileToggle.getAttribute(name));
      } else {
        toggle.removeAttribute(name);
      }
    }
    // Copy any site color from the tile's button
    const mark =
      getComputedStyle(tileToggle).getPropertyValue("--wp-photo-pressed");
    toggle.style.setProperty("--wp-photo-pressed", mark);
  }

  function lightboxParts() {
    // Rebuild if a page swap detached the old dialog
    if (lightbox && lightbox.dialog.isConnected) return lightbox;
    const img = make("img", { alt: "" });
    const prev = make(
      "button",
      {
        class: "wp-lightbox-button wp-lightbox-prev",
        type: "button",
        "aria-label": "Previous photo",
      },
      "‹",
    );
    const next = make(
      "button",
      {
        class: "wp-lightbox-button wp-lightbox-next",
        type: "button",
        "aria-label": "Next photo",
      },
      "›",
    );
    const close = make(
      "button",
      {
        class: "wp-lightbox-button wp-lightbox-close",
        type: "button",
        "aria-label": "Close",
        "data-wp-dialog-close": true,
        autofocus: true,
      },
      "×",
    );
    const toggle = make("button", {
      class: "wp-lightbox-toggle",
      type: "button",
    });
    const error = make("span", { class: "wp-lightbox-error", role: "status" });
    // Tab order: top corners, then previous and next
    const stage = make(
      "div",
      { class: "wp-lightbox-stage" },
      img,
      error,
      close,
      toggle,
      prev,
      next,
    );
    const count = make("p", { class: "wp-lightbox-count" });
    const caption = make("p");
    const body = make(
      "div",
      { class: "wp-dialog-body", "aria-live": "polite" },
      count,
      caption,
    );
    const dialog = make(
      "dialog",
      { class: "wp-dialog wp-dialog-lightbox", "aria-label": "Photo" },
      make("div", {}, stage, body),
      make("div", { class: "wp-toasts", role: "status" }),
    );
    document.body.append(dialog);

    img.addEventListener("load", function () {
      stage.removeAttribute("aria-busy");
    });
    img.addEventListener("error", function () {
      if (!img.hasAttribute("src")) return;
      stage.removeAttribute("aria-busy");
      img.hidden = true;
      error.textContent = img.alt
        ? "Couldn't load the photo. " + img.alt
        : "Couldn't load the photo.";
    });
    prev.addEventListener("click", function () {
      showLightbox(lightboxIndex - 1);
    });
    next.addEventListener("click", function () {
      showLightbox(lightboxIndex + 1);
    });
    toggle.addEventListener("click", function () {
      tileToggle.click();
    });
    // Recopy when the tile's button changes
    const toggleWatcher = new MutationObserver(function () {
      copyTileToggle(toggle);
    });
    dialog.addEventListener("close", function () {
      toggleWatcher.disconnect();
      img.removeAttribute("src");
      lightboxLinks[lightboxIndex].focus();
    });
    lightbox = {
      dialog,
      stage,
      img,
      error,
      close,
      toggle,
      toggleWatcher,
      prev,
      next,
      body,
      count,
      caption,
    };
    return lightbox;
  }

  function showLightbox(index) {
    const {
      dialog,
      stage,
      img,
      error,
      close,
      toggle,
      toggleWatcher,
      prev,
      next,
      body,
      count,
      caption,
    } = lightboxParts();
    lightboxIndex = (index + lightboxLinks.length) % lightboxLinks.length;
    const link = lightboxLinks[lightboxIndex];
    const thumb = link.querySelector("img");
    stage.setAttribute("aria-busy", "true");
    error.textContent = "";
    img.hidden = false;
    img.alt = thumb ? thumb.alt : "";
    img.src = link.dataset.wpLightboxLarge || link.href;

    const tile = link.closest(".wp-photos > li");
    const captionText =
      link.dataset.wpLightboxCaption ||
      link.querySelector(".wp-photo-caption")?.textContent ||
      tile?.querySelector(".wp-photo-label")?.innerText.replace(/\s+/g, " ") ||
      "";
    caption.replaceChildren(captionText);
    if (link.dataset.wpLightboxLarge && img.src !== link.href) {
      if (captionText) caption.append(" · ");
      caption.append(
        make(
          "a",
          {
            href: link.href,
            target: "_blank",
            rel: "noopener",
            class: "wp-new-tab",
          },
          "View on " + link.hostname,
        ),
      );
    }
    caption.hidden = caption.textContent === "";

    const several = lightboxLinks.length > 1;
    prev.hidden = !several;
    next.hidden = !several;
    count.hidden = !several;
    count.textContent = lightboxIndex + 1 + " of " + lightboxLinks.length;
    body.hidden = caption.hidden && count.hidden;

    tileToggle = tile?.querySelector(".wp-photo-toggle");
    toggleWatcher.disconnect();
    if (tileToggle) {
      copyTileToggle(toggle);
      toggleWatcher.observe(tileToggle, {
        attributes: true,
        childList: true,
        characterData: true,
        subtree: true,
      });
    } else {
      if (document.activeElement === toggle) close.focus();
      toggle.hidden = true;
    }

    if (!dialog.open) dialog.showModal();
  }

  document.addEventListener("click", function (e) {
    const link = e.target.closest("a[data-wp-lightbox]");
    if (!link) return;
    if (disabledClicks.has(e)) {
      e.preventDefault();
      return;
    }
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
      return;
    e.preventDefault();
    const group = CSS.escape(link.dataset.wpLightbox);
    // Step through the links outside hidden elements
    const photoOf = function (a) {
      return a.dataset.wpLightboxLarge || a.href;
    };
    const byPhoto = new Map();
    document
      .querySelectorAll('a[data-wp-lightbox="' + group + '"]')
      .forEach(function (a) {
        if (!a.closest("[hidden]") && !byPhoto.has(photoOf(a)))
          byPhoto.set(photoOf(a), a);
      });
    if (!link.closest('[aria-hidden="true"]')) byPhoto.set(photoOf(link), link);
    lightboxLinks = [...byPhoto.values()];
    showLightbox(lightboxLinks.indexOf(byPhoto.get(photoOf(link))));
  });

  // Listen on the document in case focus falls to the body
  document.addEventListener("keydown", function (e) {
    if (!lightbox || !lightbox.dialog.open) return;
    // Skip keys for a confirmation opened over the lightbox
    const inDialog = e.target.closest("dialog");
    if (inDialog && inDialog !== lightbox.dialog) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (lightboxLinks.length < 2) return;
    const step = arrowStep(e.key, lightbox.dialog);
    if (step) showLightbox(lightboxIndex + step);
  });

  // Combobox
  // wpCombobox(input, options) adds a suggestion list to an input in .wp-combobox
  // Returns { close, destroy, search }, the same object on repeat calls
  // options:
  // - sources: functions (text, signal) returning a promise of items
  //   { label, meta, description, group, action }
  //   action marks a command row, such as "Create ..."
  //   signal aborts when the search goes stale
  // - onPick(item): chosen row
  // - onEnter(text): Enter on typed text with no row highlighted
  //   return false to keep restore's text
  // - onClose(reason, count): the user closed a list of count rows
  //   reason is "pick", "escape", "blur", "enter", or "edit"
  // - emptyText(text): message for no matches, "No matches" by default
  //   false shows no message
  // - errorText(error): message when a source fails, "Couldn't search. Try again." by
  //   default
  // - noteText(text, items): message under the results
  // - showOnFocus: search the empty field on focus
  // - showOnArrow: search the empty field on Up or Down
  // - preselectFirst: highlight the first result
  // - restore: put back the text from before the user's edit when they leave
  //   the field or press Escape without picking
  //   "always" also puts it back in a field the user emptied
  // - manual: search on Enter or search() only
  //   keeps the input's autocomplete attribute
  // - submitOnEnter: false stops Enter from submitting the form
  const combos = new WeakMap();
  let comboCount = 0;
  window.wpCombobox = function (input, options) {
    if (combos.has(input)) return combos.get(input);
    comboCount += 1;
    const list = make("ul", {
      class: "wp-combobox-list",
      role: "listbox",
      id: "wp-combobox-" + comboCount,
      tabindex: "-1",
      hidden: true,
    });
    // Announce messages and counts outside the listbox
    const status = make("div", { class: "wp-visually-hidden", role: "status" });
    input.after(list, status);
    // Anchor the list in a dialog
    const anchorName = "--" + list.id;
    list.parentElement.style.setProperty("anchor-name", anchorName);
    list.style.setProperty("position-anchor", anchorName);
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-controls", list.id);
    const autocomplete = input.getAttribute("autocomplete");
    // In manual mode, typing doesn't open the list so browser's autofill still works
    if (!options.manual) input.setAttribute("autocomplete", "off");

    let items = [];
    let active = -1;
    let searchId = 0;
    let timer = null;
    let controller = null;
    let runningQuery = null;
    let shownResults = false;
    let failed = false;
    let failure = null;
    let openStep = 0; // Arrow that opened the list: 1 for first result, -1 for last row
    let textBeforeEdit = null; // null while the user has no edit to undo

    // Name the list on opening, once its label is on the page
    function nameList() {
      if (
        list.hasAttribute("aria-labelledby") ||
        list.hasAttribute("aria-label")
      )
        return;
      const label = input.labels[0];
      if (label) {
        if (!label.id) label.id = list.id + "-label";
        list.setAttribute("aria-labelledby", label.id);
      } else if (input.hasAttribute("aria-labelledby")) {
        list.setAttribute(
          "aria-labelledby",
          input.getAttribute("aria-labelledby"),
        );
      } else {
        const name = input.getAttribute("aria-label") || input.placeholder;
        if (name) list.setAttribute("aria-label", name);
      }
    }

    // reason: what the user did, for onClose
    function hide(reason) {
      const wasShown = !list.hidden;
      list.hidden = true;
      openStep = 0;
      status.textContent = "";
      input.setAttribute("aria-expanded", "false");
      setActive(-1);
      if (wasShown && reason && options.onClose)
        options.onClose(reason, items.length);
    }

    function close(reason) {
      clearTimeout(timer);
      timer = null;
      // Make any running search stale
      searchId += 1;
      if (controller) controller.abort();
      runningQuery = null;
      hide(reason);
    }

    function restore() {
      if (textBeforeEdit === null) return;
      input.value = textBeforeEdit;
      textBeforeEdit = null;
    }

    // Keep a manual search running when a click on its button blurs the input
    // Restore first, so onClose sees the field's final text
    function onBlur() {
      restore();
      if (options.manual && runningQuery !== null) hide("blur");
      else close("blur");
    }

    // Scroll only the list
    function scrollToOption(option) {
      const top = option.offsetTop;
      const bottom = top + option.offsetHeight;
      if (top < list.scrollTop) list.scrollTop = top;
      else if (bottom > list.scrollTop + list.clientHeight)
        list.scrollTop = bottom - list.clientHeight;
    }

    function setActive(index) {
      const previous = list.querySelector('[aria-selected="true"]');
      if (previous) previous.setAttribute("aria-selected", "false");
      active = index;
      const option = list.querySelector('[data-index="' + index + '"]');
      if (!option) {
        input.removeAttribute("aria-activedescendant");
        return;
      }
      option.setAttribute("aria-selected", "true");
      scrollToOption(option);
      input.setAttribute("aria-activedescendant", option.id);
    }

    function optionRow(item, index) {
      return make(
        "li",
        {
          class:
            "wp-combobox-option" + (item.action ? " wp-combobox-action" : ""),
          role: "option",
          id: list.id + "-" + index,
          "data-index": index,
          "aria-selected": "false",
        },
        make("span", { class: "wp-combobox-label" }, item.label),
        item.meta && make("span", { class: "wp-combobox-meta" }, item.meta),
        item.description &&
          make("span", { class: "wp-combobox-description" }, item.description),
      );
    }

    // outstanding: sources yet to answer
    // slow: search has run for 200 ms
    function render(results, query, outstanding, slow) {
      // Keep the same row active as sources answer
      const activeItem = items[active];
      items = results.flat();
      active = activeItem ? items.indexOf(activeItem) : -1;
      list.replaceChildren();

      let group = null;
      let groupList = null;
      items.forEach(function (item, index) {
        if (item.group !== group) {
          group = item.group;
          groupList = null;
          if (group) {
            const headingId = list.id + "-group-" + index;
            groupList = make(
              "ul",
              { role: "group", "aria-labelledby": headingId },
              make(
                "li",
                {
                  class: "wp-combobox-heading",
                  role: "presentation",
                  id: headingId,
                },
                group,
              ),
            );
            list.append(make("li", { role: "presentation" }, groupList));
          }
        }
        const row = optionRow(item, index);
        if (groupList) groupList.append(row);
        else list.append(row);
      });

      const found = items.filter(function (item) {
        return !item.action;
      }).length;
      let message = null;
      if (outstanding && slow) message = "Searching...";
      else if (failed)
        message = options.errorText
          ? options.errorText(failure)
          : "Couldn't search. Try again.";
      else if (!outstanding && !found && options.emptyText !== false)
        message = options.emptyText ? options.emptyText(query) : "No matches";
      else if (!outstanding && found && options.noteText)
        message = options.noteText(query, items);
      if (message) {
        list.append(
          make(
            "li",
            { class: "wp-combobox-status", role: "presentation" },
            outstanding &&
              make("span", { class: "wp-spinner", "aria-hidden": "true" }),
            message,
          ),
        );
      }
      // Announce the count + any message
      const count = found === 1 ? "1 result" : found + " results";
      if (outstanding) status.textContent = "";
      else if (found && !failed)
        status.textContent = message ? count + ". " + message : count;
      else status.textContent = message || "";

      const wasHidden = list.hidden;
      if (wasHidden) nameList();
      list.hidden = list.childElementCount === 0;
      input.setAttribute("aria-expanded", String(!list.hidden));
      // Show the list, but keep the input visible if both don't fit
      // Let a fixed list in a dialog flip into view
      if (wasHidden && !list.hidden) {
        if (getComputedStyle(list).position !== "fixed")
          list.scrollIntoView({ block: "nearest" });
        input.scrollIntoView({ block: "nearest" });
      }

      const firstResult = items.findIndex(function (item) {
        return !item.action;
      });
      if (firstResult >= 0) {
        if (options.preselectFirst && !shownResults && active < 0)
          active = firstResult;
        shownResults = true;
      }
      const settled = !outstanding && items.length > 0;
      if (openStep > 0 && active < 0 && (firstResult >= 0 || settled)) {
        active = Math.max(firstResult, 0);
        openStep = 0;
      } else if (openStep < 0 && active < 0 && settled) {
        active = items.length - 1;
        openStep = 0;
      }
      setActive(active);
    }

    function search(byArrow) {
      clearTimeout(timer);
      timer = null;
      const query = input.value.trim();
      const searchesEmpty =
        options.showOnFocus || (byArrow && options.showOnArrow);
      if (!query && !searchesEmpty) {
        close();
        return;
      }
      // Let a running manual search for the same text finish
      if (options.manual && query === runningQuery) return;
      searchId += 1;
      const id = searchId;
      if (controller) controller.abort();
      controller = new AbortController();
      runningQuery = query;
      const signal = controller.signal;
      const results = options.sources.map(function () {
        return [];
      });
      let outstanding = options.sources.length;
      let slow = false;
      setActive(-1);
      shownResults = false;
      failed = false;
      failure = null;
      status.textContent = "";

      setTimeout(function () {
        slow = true;
        const waiting = id === searchId && outstanding > 0;
        if (waiting && document.activeElement === input)
          render(results, query, true, true);
      }, 200);

      options.sources.forEach(function (source, index) {
        Promise.resolve()
          .then(function () {
            return source(query, signal);
          })
          .then(
            function (result) {
              if (id === searchId) results[index] = result || [];
            },
            function (error) {
              if (id !== searchId) return;
              failed = true;
              failure = error;
            },
          )
          .then(function () {
            outstanding -= 1;
            if (id !== searchId) return;
            if (outstanding === 0) runningQuery = null;
            // Drop answers that arrive after focus leaves
            if (document.activeElement === input)
              render(results, query, outstanding > 0, slow);
          });
      });
    }

    function pick(item) {
      close("pick");
      options.onPick(item);
      textBeforeEdit = null;
    }

    function moveActive(step) {
      const last = items.length - 1;
      let next = active + step;
      if (next > last) next = 0;
      if (next < 0) next = last;
      setActive(next);
    }

    function searchSoon() {
      clearTimeout(timer);
      timer = setTimeout(search, 150);
    }

    // Delay the search so tabbing past the field cancels it
    function onFocus() {
      if (options.showOnFocus && !input.value.trim()) searchSoon();
    }

    function onBeforeInput() {
      if (textBeforeEdit === null) textBeforeEdit = input.value;
    }

    function onInput(e) {
      const emptied = input.value === "" && options.restore !== "always";
      if (emptied || !e.isTrusted) textBeforeEdit = null;
      // Stop clicks on old results while the next search waits
      close("edit");
      if (!options.manual) searchSoon();
    }

    function onKeydown(e) {
      // Skip composition keys, such as Safari's final Enter with keyCode 229
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        if (list.hidden) {
          openStep = e.altKey ? 0 : step;
          search(true);
        } else if (items.length) {
          moveActive(step);
        }
      } else if (e.key === "Enter") {
        const typed = input.value.trim();
        if (active >= 0) {
          e.preventDefault();
          pick(items[active]);
        } else if (options.manual && typed) {
          e.preventDefault();
          search();
        } else if (options.onEnter && typed) {
          e.preventDefault();
          close("enter");
          if (options.onEnter(typed) !== false) textBeforeEdit = null;
        } else if (options.submitOnEnter === false) {
          e.preventDefault();
        }
      } else if (e.key === "Escape") {
        const edited =
          textBeforeEdit !== null && textBeforeEdit !== input.value;
        if (list.hidden && !edited && timer === null && runningQuery === null)
          return;
        e.preventDefault();
        e.stopPropagation();
        restore();
        close("escape");
      } else if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
        setActive(-1);
      }
    }

    // Keep focus in the input
    function onListMousedown(e) {
      e.preventDefault();
    }
    function onListMousemove(e) {
      const option = e.target.closest("[data-index]");
      if (!option) return;
      const index = Number(option.dataset.index);
      if (index !== active) setActive(index);
    }
    function onListClick(e) {
      const option = e.target.closest("[data-index]");
      if (option) pick(items[Number(option.dataset.index)]);
    }

    function destroy() {
      close();
      input.removeEventListener("beforeinput", onBeforeInput);
      input.removeEventListener("input", onInput);
      input.removeEventListener("focus", onFocus);
      input.removeEventListener("blur", onBlur);
      input.removeEventListener("keydown", onKeydown);
      list.parentElement.style.removeProperty("anchor-name");
      list.remove();
      status.remove();
      for (const name of [
        "role",
        "aria-autocomplete",
        "aria-expanded",
        "aria-controls",
      ])
        input.removeAttribute(name);
      if (autocomplete === null) input.removeAttribute("autocomplete");
      else input.setAttribute("autocomplete", autocomplete);
      combos.delete(input);
    }

    if (options.restore) input.addEventListener("beforeinput", onBeforeInput);
    input.addEventListener("input", onInput);
    input.addEventListener("focus", onFocus);
    input.addEventListener("blur", onBlur);
    input.addEventListener("keydown", onKeydown);
    list.addEventListener("mousedown", onListMousedown);
    list.addEventListener("mousemove", onListMousemove);
    list.addEventListener("click", onListClick);

    const combo = {
      // Passes no reason, so onClose isn't called
      close: function () {
        close();
      },
      destroy,
      // Focus the input, whose keys and blur control the list
      search: function () {
        input.focus();
        search();
      },
    };
    combos.set(input, combo);
    // Catch a focus event that fired before setup
    if (document.activeElement === input) onFocus();
    return combo;
  };

  // Set up the markup already on the page
  function init() {
    wpMarkCurrentPage();
    wpClamp();
    pageToasts();
    document.querySelectorAll("dialog").forEach(function (dialog) {
      dialogToasts(dialog);
    });
    document.querySelectorAll("img[data-wp-initials]").forEach(function (img) {
      if (img.complete && img.naturalWidth === 0) showInitials(img);
    });
    document.querySelectorAll("[data-wp-tabs]").forEach(function (list) {
      wpTabs(list);
    });
    document.querySelectorAll("[data-wp-toc]").forEach(function (nav) {
      wpToc(nav);
    });
    document.querySelectorAll("[data-wp-marquee]").forEach(function (marquee) {
      wpMarquee(marquee);
    });
    const sortable = new Set();
    document.querySelectorAll("th[data-wp-sort]").forEach(function (th) {
      sortable.add(th.closest("table"));
    });
    sortable.forEach(function (table) {
      wpSortable(table);
    });
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
