(() => {
  const config = window.SITE_CONFIG || {};
  const $ = (selector) => document.querySelector(selector);
  const configured = config.supabaseUrl && config.supabaseAnonKey &&
    !config.supabaseUrl.includes("YOUR_") && !config.supabaseAnonKey.includes("YOUR_");
  const client = configured && window.supabase
    ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey)
    : null;

  const PHOTO_BUCKET = "vehicle-photos";
  const PHOTO_MAX_SIDE = 1280;
  const PHOTO_QUALITY = 0.82;

  const loginForm = $("#loginForm");
  const loginMessage = $("#loginMessage");
  const signupBox = $("#signupBox");
  const signupForm = $("#signupForm");
  const signupMessage = $("#signupMessage");
  const dashboard = $("#dashboard");
  const adminReviews = $("#adminReviews");
  const dashboardMessage = $("#dashboardMessage");
  const adminVehicles = $("#adminVehicles");
  const vehicleForm = $("#vehicleForm");
  const vehicleMessage = $("#vehicleMessage");
  const vehicleImage = $("#vehicleImage");
  const photoPreview = $("#photoPreview");
  const photoCamera = $("#photoCamera");
  const photoFile = $("#photoFile");
  const photoRemove = $("#photoRemove");
  const ownerSection = $("#ownerSection");
  const addAdminForm = $("#addAdminForm");
  const userList = $("#userList");
  const usersMessage = $("#usersMessage");

  let currentUserId = null;
  let isOwner = false;
  let pendingPhoto = null;      // resized image waiting to be uploaded
  let pendingPreviewUrl = null; // temporary preview URL for that image
  let originalPhotoUrl = "";    // photo the car had when editing started

  function logAdminError(action, error) {
    console.error(`[Admin] ${action}:`, error);
  }

  function getSignInErrorMessage(error) {
    const code = (error.code || "").toLowerCase();
    const details = (error.message || "").toLowerCase();
    if (code === "email_not_confirmed" || details.includes("email not confirmed")) {
      return "Please confirm your email first. Check your inbox for the confirmation link.";
    }
    if (code === "invalid_credentials" || details.includes("invalid login credentials")) {
      return "That email and password don't match. Check them and try again.";
    }
    if (error.status === 429 || details.includes("rate limit")) {
      return "There have been too many sign-in attempts. Please wait a few minutes and try again.";
    }
    if (details.includes("fetch") || details.includes("network")) {
      return "We couldn't reach the sign-in service. Check your internet connection and try again.";
    }
    return "We couldn't sign you in. Check your details and try again.";
  }

  if (!client) {
    loginMessage.textContent = "Connect Supabase first by completing config.js and the database setup.";
    loginForm.querySelector("button").disabled = true;
    signupBox.hidden = true;
    return;
  }

  // ---------- Sign in / sign up / admin check ----------

  async function checkAdmin() {
    const { data: { user } } = await client.auth.getUser();
    if (!user) return showLogin();
    const { data, error } = await client.from("admins").select("user_id,role").eq("user_id", user.id).maybeSingle();
    if (error) {
      logAdminError("Verify admin access", error);
      await client.auth.signOut();
      loginMessage.textContent = "We couldn't verify admin access. Please try again, or make sure supabase-update.sql has been run.";
      return showLogin();
    }
    if (!data) {
      await client.auth.signOut();
      loginMessage.textContent = "You signed in, but this account doesn't have website admin access yet. Ask the owner to add you.";
      return showLogin();
    }
    currentUserId = user.id;
    isOwner = data.role === "owner";
    loginForm.hidden = true;
    signupBox.hidden = true;
    dashboard.hidden = false;
    ownerSection.hidden = !isOwner;
    await loadReviews();
    await loadVehicles();
    if (isOwner) await loadUsers();
  }

  function showLogin() {
    currentUserId = null;
    isOwner = false;
    loginForm.hidden = false;
    signupBox.hidden = false;
    dashboard.hidden = true;
    ownerSection.hidden = true;
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginMessage.textContent = "Signing in…";
    const { error } = await client.auth.signInWithPassword({
      email: $("#email").value.trim(),
      password: $("#password").value
    });
    if (error) {
      logAdminError("Sign in", error);
      loginMessage.textContent = getSignInErrorMessage(error);
      return;
    }
    loginMessage.textContent = "";
    await checkAdmin();
  });

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    signupMessage.textContent = "Creating account…";
    const { data, error } = await client.auth.signUp({
      email: $("#signupEmail").value.trim(),
      password: $("#signupPassword").value,
      options: { emailRedirectTo: window.location.href.split("#")[0] }
    });
    if (error) {
      logAdminError("Sign up", error);
      signupMessage.textContent = error.status === 429
        ? "Too many attempts. Please wait a few minutes and try again."
        : (error.message || "We couldn't create the account. Please try again.");
      return;
    }
    if (data && data.session) await client.auth.signOut();
    signupForm.reset();
    signupMessage.textContent = "Account created. Check your email to confirm it, then ask the owner to give you admin access.";
  });

  $("#logoutButton").addEventListener("click", async () => {
    await client.auth.signOut();
    showLogin();
    loginMessage.textContent = "You have signed out.";
  });

  // ---------- Reviews ----------

  async function loadReviews() {
    dashboardMessage.textContent = "Loading reviews…";
    const { data, error } = await client.from("reviews")
      .select("id,name,rating,experience,status,created_at")
      .order("created_at", { ascending: false });
    if (error) {
      logAdminError("Load reviews", error);
      dashboardMessage.textContent = "We couldn't load reviews. Check your connection and admin access, then try again.";
      return;
    }
    dashboardMessage.textContent = `${data.length} review(s)`;
    adminReviews.innerHTML = "";
    if (!data.length) {
      adminReviews.innerHTML = '<p class="muted">No reviews have been submitted yet.</p>';
      return;
    }
    data.forEach(review => {
      const card = document.createElement("article");
      card.className = "admin-review";
      const heading = document.createElement("div");
      heading.className = "admin-review-heading";
      const title = document.createElement("strong");
      title.textContent = `${review.name} · ${"★".repeat(review.rating)}`;
      const status = document.createElement("span");
      status.className = `status status-${review.status}`;
      status.textContent = review.status;
      heading.append(title, status);
      const body = document.createElement("p");
      body.textContent = review.experience;
      const date = document.createElement("small");
      date.textContent = new Date(review.created_at).toLocaleString();
      const actions = document.createElement("div");
      actions.className = "admin-actions";
      if (review.status !== "approved") {
        const approve = document.createElement("button");
        approve.className = "button button-small";
        approve.textContent = "Approve";
        approve.addEventListener("click", () => updateReview(review.id, "approved"));
        actions.append(approve);
      }
      if (review.status !== "rejected") {
        const reject = document.createElement("button");
        reject.className = "button button-small button-outline";
        reject.textContent = "Reject";
        reject.addEventListener("click", () => updateReview(review.id, "rejected"));
        actions.append(reject);
      }
      const remove = document.createElement("button");
      remove.className = "button button-small button-danger";
      remove.textContent = "Delete";
      remove.addEventListener("click", () => deleteReview(review.id));
      actions.append(remove);
      card.append(heading, body, date, actions);
      adminReviews.append(card);
    });
  }

  async function updateReview(id, status) {
    dashboardMessage.textContent = "Updating…";
    const { error } = await client.from("reviews").update({ status }).eq("id", id);
    if (error) logAdminError("Update review", error);
    dashboardMessage.textContent = error ? "We couldn't update this review. Please try again." : "Review updated.";
    if (!error) await loadReviews();
  }

  async function deleteReview(id) {
    if (!window.confirm("Permanently delete this review?")) return;
    const { error } = await client.from("reviews").delete().eq("id", id);
    if (error) logAdminError("Delete review", error);
    dashboardMessage.textContent = error ? "We couldn't delete this review. Please try again." : "Review deleted.";
    if (!error) await loadReviews();
  }

  // ---------- Car photos (camera / upload) ----------

  function setPreview(url) {
    photoPreview.innerHTML = "";
    if (url) {
      const img = document.createElement("img");
      img.src = url;
      img.alt = "Car photo preview";
      photoPreview.append(img);
    } else {
      const span = document.createElement("span");
      span.textContent = "No photo";
      photoPreview.append(span);
    }
    photoRemove.hidden = !url;
  }

  function clearPendingPhoto() {
    pendingPhoto = null;
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    pendingPreviewUrl = null;
  }

  async function loadBitmap(file) {
    if (window.createImageBitmap) {
      try {
        return await createImageBitmap(file, { imageOrientation: "from-image" });
      } catch (e) { /* fall back to <img> below */ }
    }
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read the image")); };
      img.src = url;
    });
  }

  async function compressImage(file) {
    const img = await loadBitmap(file);
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    if (img.close) img.close();
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        blob => blob ? resolve(blob) : reject(new Error("Could not process the image")),
        "image/jpeg",
        PHOTO_QUALITY
      );
    });
  }

  async function handlePhotoChosen(input) {
    const file = input.files && input.files[0];
    input.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      vehicleMessage.textContent = "Please choose an image file.";
      return;
    }
    vehicleMessage.textContent = "Preparing photo…";
    try {
      const blob = await compressImage(file);
      clearPendingPhoto();
      pendingPhoto = blob;
      pendingPreviewUrl = URL.createObjectURL(blob);
      setPreview(pendingPreviewUrl);
      vehicleMessage.textContent = "Photo ready. It will be uploaded when you save the car.";
    } catch (error) {
      logAdminError("Prepare photo", error);
      vehicleMessage.textContent = "We couldn't read that photo. Try a different one.";
    }
  }

  async function uploadPhoto(blob) {
    const name = (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const path = `${name}.jpg`;
    const { error } = await client.storage.from(PHOTO_BUCKET).upload(path, blob, {
      contentType: "image/jpeg",
      cacheControl: "31536000"
    });
    if (error) throw error;
    return client.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
  }

  async function removeStoredPhoto(url) {
    if (!url) return;
    const marker = `/storage/v1/object/public/${PHOTO_BUCKET}/`;
    const index = url.indexOf(marker);
    if (index === -1) return; // not one of our uploaded photos
    const path = decodeURIComponent(url.slice(index + marker.length).split("?")[0]);
    const { error } = await client.storage.from(PHOTO_BUCKET).remove([path]);
    if (error) logAdminError("Remove old photo", error);
  }

  $("#photoCameraButton").addEventListener("click", () => photoCamera.click());
  $("#photoFileButton").addEventListener("click", () => photoFile.click());
  photoCamera.addEventListener("change", () => handlePhotoChosen(photoCamera));
  photoFile.addEventListener("change", () => handlePhotoChosen(photoFile));
  photoRemove.addEventListener("click", () => {
    clearPendingPhoto();
    vehicleImage.value = "";
    setPreview("");
  });

  // ---------- Cars ----------

  function resetVehicleForm() {
    vehicleForm.reset();
    $("#vehicleId").value = "";
    vehicleImage.value = "";
    originalPhotoUrl = "";
    clearPendingPhoto();
    setPreview("");
    $("#vehicleAvailable").checked = true;
    $("#vehicleSubmit").textContent = "Add car";
    $("#vehicleCancel").hidden = true;
  }

  async function loadVehicles() {
    vehicleMessage.textContent = "Loading cars…";
    const { data, error } = await client.from("vehicles")
      .select("id,name,seats,luggage,description,image_url,is_available,created_at")
      .order("created_at", { ascending: false });
    if (error) {
      logAdminError("Load cars", error);
      vehicleMessage.textContent = "We couldn't load the cars. Refresh the page and try again.";
      return;
    }
    vehicleMessage.textContent = `${data.length} car(s)`;
    adminVehicles.innerHTML = "";
    if (!data.length) {
      adminVehicles.innerHTML = '<p class="muted">No cars have been added yet.</p>';
      return;
    }
    data.forEach(vehicle => {
      const card = document.createElement("article");
      card.className = "admin-review admin-vehicle";
      const heading = document.createElement("div");
      heading.className = "admin-review-heading";
      const title = document.createElement("strong");
      title.textContent = vehicle.name;
      const status = document.createElement("span");
      status.className = `status ${vehicle.is_available ? "status-approved" : "status-rejected"}`;
      status.textContent = vehicle.is_available ? "Available" : "Unavailable";
      heading.append(title, status);
      const body = document.createElement("p");
      body.textContent = [vehicle.seats ? `${vehicle.seats} seats` : "", vehicle.luggage ? `Luggage: ${vehicle.luggage}` : "", vehicle.description || ""].filter(Boolean).join(" · ");
      card.append(heading, body);
      if (vehicle.image_url) {
        const thumb = document.createElement("img");
        thumb.className = "admin-thumb";
        thumb.src = vehicle.image_url;
        thumb.alt = vehicle.name;
        thumb.loading = "lazy";
        card.append(thumb);
      }
      const actions = document.createElement("div");
      actions.className = "admin-actions";

      const edit = document.createElement("button");
      edit.className = "button button-small button-outline";
      edit.textContent = "Edit";
      edit.addEventListener("click", () => editVehicle(vehicle));

      const toggle = document.createElement("button");
      toggle.className = "button button-small";
      toggle.textContent = vehicle.is_available ? "Mark unavailable" : "Mark available";
      toggle.addEventListener("click", () => toggleVehicle(vehicle));

      const remove = document.createElement("button");
      remove.className = "button button-small button-danger";
      remove.textContent = "Delete";
      remove.addEventListener("click", () => deleteVehicle(vehicle));
      actions.append(edit, toggle, remove);
      card.append(actions);
      adminVehicles.append(card);
    });
  }

  function editVehicle(vehicle) {
    clearPendingPhoto();
    $("#vehicleId").value = vehicle.id;
    $("#vehicleName").value = vehicle.name;
    $("#vehicleSeats").value = vehicle.seats || "";
    $("#vehicleLuggage").value = vehicle.luggage || "";
    $("#vehicleDescription").value = vehicle.description || "";
    vehicleImage.value = vehicle.image_url || "";
    originalPhotoUrl = vehicle.image_url || "";
    setPreview(originalPhotoUrl);
    $("#vehicleAvailable").checked = vehicle.is_available;
    $("#vehicleSubmit").textContent = "Save car";
    $("#vehicleCancel").hidden = false;
    vehicleForm.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function toggleVehicle(vehicle) {
    vehicleMessage.textContent = "Updating…";
    const { error } = await client.from("vehicles").update({ is_available: !vehicle.is_available }).eq("id", vehicle.id);
    if (error) logAdminError("Update car availability", error);
    vehicleMessage.textContent = error ? "We couldn't update this car. Please try again." : "Car availability updated.";
    if (!error) await loadVehicles();
  }

  async function deleteVehicle(vehicle) {
    if (!window.confirm("Permanently delete this car?")) return;
    vehicleMessage.textContent = "Deleting…";
    const { error } = await client.from("vehicles").delete().eq("id", vehicle.id);
    if (error) {
      logAdminError("Delete car", error);
      vehicleMessage.textContent = "We couldn't delete this car. Please try again.";
      return;
    }
    await removeStoredPhoto(vehicle.image_url);
    vehicleMessage.textContent = "Car deleted.";
    await loadVehicles();
  }

  vehicleForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    vehicleMessage.textContent = "Saving…";
    const id = $("#vehicleId").value;
    const name = $("#vehicleName").value.trim();
    if (name.length < 2) {
      vehicleMessage.textContent = "Enter a valid car name.";
      return;
    }
    const submit = $("#vehicleSubmit");
    submit.disabled = true;

    let imageUrl = vehicleImage.value || null;
    let uploadedUrl = null;
    if (pendingPhoto) {
      vehicleMessage.textContent = "Uploading photo…";
      try {
        uploadedUrl = await uploadPhoto(pendingPhoto);
        imageUrl = uploadedUrl;
      } catch (error) {
        logAdminError("Upload photo", error);
        vehicleMessage.textContent = "We couldn't upload the photo. Check your connection and try again.";
        submit.disabled = false;
        return;
      }
    }

    const payload = {
      name,
      seats: $("#vehicleSeats").value ? Number($("#vehicleSeats").value) : null,
      luggage: $("#vehicleLuggage").value.trim() || null,
      description: $("#vehicleDescription").value.trim() || null,
      image_url: imageUrl,
      is_available: $("#vehicleAvailable").checked
    };
    const result = id
      ? await client.from("vehicles").update(payload).eq("id", id)
      : await client.from("vehicles").insert(payload);
    submit.disabled = false;
    if (result.error) {
      logAdminError(id ? "Update car" : "Add car", result.error);
      if (uploadedUrl) await removeStoredPhoto(uploadedUrl); // don't leave an orphan upload
      vehicleMessage.textContent = "We couldn't save this car. Check the details and try again.";
      return;
    }
    if (originalPhotoUrl && originalPhotoUrl !== imageUrl) await removeStoredPhoto(originalPhotoUrl);
    resetVehicleForm();
    vehicleMessage.textContent = id ? "Car updated." : "Car added.";
    await loadVehicles();
  });

  $("#vehicleCancel").addEventListener("click", resetVehicleForm);

  // ---------- Owner: team & access ----------

  function userBadge(user) {
    if (user.role === "owner") return { text: "Owner", cls: "status-owner" };
    if (user.role === "admin") return { text: "Admin", cls: "status-approved" };
    if (!user.email_confirmed) return { text: "Email not confirmed", cls: "status-pending" };
    return { text: "No admin access", cls: "" };
  }

  async function loadUsers() {
    usersMessage.textContent = "Loading users…";
    const { data, error } = await client.rpc("list_users");
    if (error) {
      logAdminError("Load users", error);
      usersMessage.textContent = "We couldn't load users. Make sure supabase-update.sql has been run.";
      return;
    }
    usersMessage.textContent = `${data.length} account(s)`;
    userList.innerHTML = "";
    data.forEach(user => {
      const card = document.createElement("article");
      card.className = "admin-review";
      const heading = document.createElement("div");
      heading.className = "admin-review-heading";
      const title = document.createElement("strong");
      title.textContent = user.id === currentUserId ? `${user.email} (you)` : user.email;
      const badge = userBadge(user);
      const status = document.createElement("span");
      status.className = `status ${badge.cls}`;
      status.textContent = badge.text;
      heading.append(title, status);
      const info = document.createElement("small");
      info.textContent = `Joined ${new Date(user.created_at).toLocaleDateString()}` +
        (user.last_sign_in_at ? ` · Last sign-in ${new Date(user.last_sign_in_at).toLocaleDateString()}` : " · Never signed in");
      card.append(heading, info);

      if (user.id !== currentUserId && user.role !== "owner") {
        const actions = document.createElement("div");
        actions.className = "admin-actions";
        const toggle = document.createElement("button");
        const makeAdmin = user.role !== "admin";
        toggle.className = makeAdmin ? "button button-small" : "button button-small button-outline";
        toggle.textContent = makeAdmin ? "Make admin" : "Remove admin access";
        toggle.addEventListener("click", () => {
          if (!makeAdmin && !window.confirm(`Remove admin access for ${user.email}?`)) return;
          runUserAction("Updating", "set_admin", { target: user.id, make_admin: makeAdmin },
            makeAdmin ? "Admin access granted." : "Admin access removed.");
        });
        const remove = document.createElement("button");
        remove.className = "button button-small button-danger";
        remove.textContent = "Delete account";
        remove.addEventListener("click", () => {
          if (!window.confirm(`Permanently delete the account for ${user.email}? They will no longer be able to sign in.`)) return;
          runUserAction("Deleting", "delete_user", { target: user.id }, "Account deleted.");
        });
        actions.append(toggle, remove);
        card.append(actions);
      }
      userList.append(card);
    });
  }

  async function runUserAction(label, rpcName, args, successMessage) {
    usersMessage.textContent = `${label}…`;
    const { error } = await client.rpc(rpcName, args);
    if (error) {
      logAdminError(rpcName, error);
      usersMessage.textContent = error.message || "Something went wrong. Please try again.";
      return false;
    }
    await loadUsers();
    usersMessage.textContent = successMessage;
    return true;
  }

  addAdminForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = $("#newAdminEmail").value.trim();
    if (!email) return;
    const ok = await runUserAction("Adding admin", "add_admin_by_email", { admin_email: email }, `${email} is now an admin.`);
    if (ok) addAdminForm.reset();
  });

  client.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") showLogin();
  });
  checkAdmin();
})();
