(() => {
  const config = window.SITE_CONFIG || {};
  const $ = (selector) => document.querySelector(selector);
  const callHref = config.phoneLink ? `tel:${config.phoneLink}` : "#";
  const waNumber = (config.whatsappNumber || "").replace(/\D/g, "");
  const waText = encodeURIComponent("Hello Padmavathi Travels, I would like to enquire about a trip. Please contact me.");
  const waHref = waNumber ? `https://wa.me/${waNumber}?text=${waText}` : "#";

  document.querySelectorAll("[data-call]").forEach((el) => {
    el.href = callHref;
    el.setAttribute("aria-label", `Call ${config.agencyName || "the travel agency"} ${config.phoneDisplay || ""}`);
  });
  const contactCallLink = $("#contactCallLink");
  if (contactCallLink) contactCallLink.textContent = `Call ${config.phoneDisplay || config.phoneLink || "the agency"}`;
  document.querySelectorAll("[data-whatsapp]").forEach((el) => el.href = waHref);
  $("#agencyLocation").textContent = config.location || "Contact us for our address";
  $("#mapLink").href = config.mapsUrl || "https://maps.google.com";
  $("#year").textContent = new Date().getFullYear();

  const menuToggle = $("#menuToggle");
  const nav = $("#mainNav");
  menuToggle.addEventListener("click", () => {
    const open = nav.classList.toggle("nav-open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
    nav.classList.remove("nav-open");
    menuToggle.setAttribute("aria-expanded", "false");
  }));

  const configured = config.supabaseUrl && config.supabaseAnonKey &&
    !config.supabaseUrl.includes("YOUR_") && !config.supabaseAnonKey.includes("YOUR_");
  const client = configured && window.supabase
    ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey)
    : null;

  const reviewsList = $("#reviewsList");
  const message = $("#reviewMessage");
  const form = $("#reviewForm");
  const vehicleGrid = $("#vehicleGrid");

  function renderReviews(reviews) {
    reviewsList.innerHTML = "";
    if (!reviews.length) {
      reviewsList.innerHTML = '<p class="muted">No approved reviews yet. If you have travelled with us, be the first to share your experience.</p>';
      return;
    }
    reviews.forEach(review => {
      const card = document.createElement("article");
      card.className = "review-card";
      const stars = document.createElement("div");
      stars.className = "stars";
      stars.textContent = "★".repeat(review.rating) + "☆".repeat(5 - review.rating);
      const quote = document.createElement("p");
      quote.textContent = `“${review.experience}”`;
      const author = document.createElement("strong");
      author.textContent = review.name;
      const date = document.createElement("small");
      date.textContent = new Date(review.created_at).toLocaleDateString();
      card.append(stars, quote, author, date);
      reviewsList.append(card);
    });
  }

  function renderVehicles(vehicles) {
    vehicleGrid.innerHTML = "";
    if (!vehicles.length) {
      vehicleGrid.innerHTML = '<p class="muted">No cars are listed right now. Please call us to check availability.</p>';
      return;
    }
    vehicles.forEach(vehicle => {
      const card = document.createElement("article");
      card.className = "vehicle-card";

      const visual = document.createElement("div");
      visual.className = "vehicle-visual vehicle-car";
      if (vehicle.image_url) {
        visual.classList.add("vehicle-photo");
        const image = document.createElement("img");
        image.src = vehicle.image_url;
        image.alt = vehicle.name;
        image.loading = "lazy";
        visual.append(image);
      } else {
        visual.textContent = "🚘";
      }

      const info = document.createElement("div");
      info.className = "vehicle-info";
      const title = document.createElement("h3");
      title.textContent = vehicle.name;
      info.append(title);

      if (vehicle.seats) {
        const seats = document.createElement("p");
        seats.textContent = `Seats: ${vehicle.seats}`;
        info.append(seats);
      }
      if (vehicle.luggage) {
        const luggage = document.createElement("p");
        luggage.textContent = `Luggage: ${vehicle.luggage}`;
        info.append(luggage);
      }
      if (vehicle.description) {
        const description = document.createElement("p");
        description.textContent = vehicle.description;
        info.append(description);
      }
      card.append(visual, info);
      vehicleGrid.append(card);
    });
  }

  async function loadReviews() {
    if (!client) {
      reviewsList.innerHTML = '<p class="muted">Customer reviews will appear here once the website database has been connected.</p>';
      return;
    }
    const { data, error } = await client.from("reviews")
      .select("id,name,rating,experience,created_at")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(12);
    if (error) {
      reviewsList.innerHTML = '<p class="muted">Reviews are temporarily unavailable. Please try again later.</p>';
      console.error("Could not load reviews:", error.message);
      return;
    }
    renderReviews(data || []);
  }

  async function loadVehicles() {
    if (!client) {
      vehicleGrid.innerHTML = '<p class="muted">Cars will appear here after the website database is connected.</p>';
      return;
    }
    const { data, error } = await client.from("vehicles")
      .select("id,name,seats,luggage,description,image_url")
      .eq("is_available", true)
      .order("created_at", { ascending: false });
    if (error) {
      vehicleGrid.innerHTML = '<p class="muted">Cars are temporarily unavailable. Please try again later.</p>';
      console.error("Could not load vehicles:", error.message);
      return;
    }
    renderVehicles(data || []);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    message.textContent = "";
    if (!client) {
      message.textContent = "The review system is not connected yet. Please try again after setup.";
      return;
    }
    const submit = form.querySelector('button[type="submit"]');
    const name = $("#reviewName").value.trim();
    const rating = Number($("#reviewRating").value);
    const experience = $("#reviewText").value.trim();
    if (name.length < 2 || experience.length < 10 || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      message.textContent = "Please enter a valid name, rating and review (at least 10 characters).";
      return;
    }
    submit.disabled = true;
    submit.textContent = "Submitting…";
    const { error } = await client.from("reviews").insert({
      name, rating, experience, status: "pending"
    });
    submit.disabled = false;
    submit.textContent = "Submit review";
    if (error) {
      message.textContent = "Sorry, your review could not be submitted. Please try again.";
      console.error("Review submission failed:", error.message);
      return;
    }
    form.reset();
    message.textContent = "Thank you! Your review has been sent for approval.";
  });

  loadVehicles();
  loadReviews();
})();
