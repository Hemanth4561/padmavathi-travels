(() => {
  const config = window.SITE_CONFIG || {};
  const $ = (selector) => document.querySelector(selector);
  const configured = config.supabaseUrl && config.supabaseAnonKey &&
    !config.supabaseUrl.includes("YOUR_") && !config.supabaseAnonKey.includes("YOUR_");
  const client = configured && window.supabase
    ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey)
    : null;
  const loginForm = $("#loginForm");
  const loginMessage = $("#loginMessage");
  const dashboard = $("#dashboard");
  const adminReviews = $("#adminReviews");
  const dashboardMessage = $("#dashboardMessage");
  const adminVehicles = $("#adminVehicles");
  const vehicleForm = $("#vehicleForm");
  const vehicleMessage = $("#vehicleMessage");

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
    return;
  }

  async function checkAdmin() {
    const { data: { user } } = await client.auth.getUser();
    if (!user) return showLogin();
    const { data, error } = await client.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
    if (error) {
      logAdminError("Verify admin access", error);
      await client.auth.signOut();
      loginMessage.textContent = "We couldn't verify admin access. Please try again, or check the Supabase setup.";
      return showLogin();
    }
    if (!data) {
      await client.auth.signOut();
      loginMessage.textContent = "You signed in, but this account doesn't have website admin access yet.";
      return showLogin();
    }
    loginForm.hidden = true;
    dashboard.hidden = false;
    await loadReviews();
    await loadVehicles();
  }

  function showLogin() {
    loginForm.hidden = false;
    dashboard.hidden = true;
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
    await checkAdmin();
  });

  $("#logoutButton").addEventListener("click", async () => {
    await client.auth.signOut();
    showLogin();
    loginMessage.textContent = "You have signed out.";
  });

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

  function resetVehicleForm() {
    vehicleForm.reset();
    $("#vehicleId").value = "";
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
      remove.addEventListener("click", () => deleteVehicle(vehicle.id));
      actions.append(edit, toggle, remove);
      card.append(heading, body, actions);
      adminVehicles.append(card);
    });
  }

  function editVehicle(vehicle) {
    $("#vehicleId").value = vehicle.id;
    $("#vehicleName").value = vehicle.name;
    $("#vehicleSeats").value = vehicle.seats || "";
    $("#vehicleLuggage").value = vehicle.luggage || "";
    $("#vehicleDescription").value = vehicle.description || "";
    $("#vehicleImage").value = vehicle.image_url || "";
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

  async function deleteVehicle(id) {
    if (!window.confirm("Permanently delete this car?")) return;
    vehicleMessage.textContent = "Deleting…";
    const { error } = await client.from("vehicles").delete().eq("id", id);
    if (error) logAdminError("Delete car", error);
    vehicleMessage.textContent = error ? "We couldn't delete this car. Please try again." : "Car deleted.";
    if (!error) await loadVehicles();
  }

  vehicleForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    vehicleMessage.textContent = "Saving…";
    const id = $("#vehicleId").value;
    const payload = {
      name: $("#vehicleName").value.trim(),
      seats: $("#vehicleSeats").value ? Number($("#vehicleSeats").value) : null,
      luggage: $("#vehicleLuggage").value.trim() || null,
      description: $("#vehicleDescription").value.trim() || null,
      image_url: $("#vehicleImage").value.trim() || null,
      is_available: $("#vehicleAvailable").checked
    };
    if (payload.name.length < 2) {
      vehicleMessage.textContent = "Enter a valid car name.";
      return;
    }
    const submit = $("#vehicleSubmit");
    submit.disabled = true;
    const result = id
      ? await client.from("vehicles").update(payload).eq("id", id)
      : await client.from("vehicles").insert(payload);
    submit.disabled = false;
    if (result.error) {
      logAdminError(id ? "Update car" : "Add car", result.error);
      vehicleMessage.textContent = "We couldn't save this car. Check the details and try again.";
      return;
    }
    resetVehicleForm();
    vehicleMessage.textContent = id ? "Car updated." : "Car added.";
    await loadVehicles();
  });

  $("#vehicleCancel").addEventListener("click", resetVehicleForm);

  client.auth.onAuthStateChange(() => { checkAdmin(); });
  checkAdmin();
})();
