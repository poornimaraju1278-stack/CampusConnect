
import { useState, useEffect } from "react";
import { supabase } from "./supabase";

const defaultEvents = [
  {
    id: 1,
    name: "Campus Tech Fest",
    date: "2026-12-17",
    venue: "Main Auditorium",
    category: "Technical",
  },
  {
    id: 2,
    name: "Cultural Celebration",
    date: "2026-12-24",
    venue: "Open Air Theatre",
    category: "Cultural",
  },
  {
    id: 3,
    name: "Web Development Workshop",
    date: "2026-12-31",
    venue: "Computer Lab",
    category: "Workshop",
  },
  {
    id: 4,
    name: "Inter-College Cricket Tournament",
    date: "2027-01-08",
    venue: "College Sports Ground",
    category: "Sports",
  },
  {
    id: 5,
    name: "AI and Machine Learning Seminar",
    date: "2027-01-15",
    venue: "Seminar Hall",
    category: "Technical",
  },
  {
    id: 6,
    name: "Annual Day Celebration",
    date: "2027-01-22",
    venue: "Main Auditorium",
    category: "Cultural",
  },
  {
    id: 7,
    name: "React JS Hands-on Workshop",
    date: "2027-01-29",
    venue: "Computer Lab 2",
    category: "Workshop",
  },
  {
    id: 8,
    name: "Badminton Championship",
    date: "2027-02-05",
    venue: "Indoor Stadium",
    category: "Sports",
  },
  {
    id: 9,
    name: "Photography and Art Exhibition",
    date: "2027-02-12",
    venue: "College Gallery",
    category: "Other",
  },
];

const defaultAnnouncements = [
  {
    id: 1,
    title: "Welcome to CampusConnect",
    content: "Check this page regularly for college event updates.",
    date: "2026-12-10",
  },
];

function getToday() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function App() {
  const [collegeName] = useState("CampusConnect");

  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const [eventName, setEventName] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventVenue, setEventVenue] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [eventCategory, setEventCategory] = useState("Technical");
  const [editingEventId, setEditingEventId] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [eventTimeFilter, setEventTimeFilter] = useState("Upcoming");

  const [studentName, setStudentName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [selectedEventId, setSelectedEventId] = useState("");

  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementContent, setAnnouncementContent] = useState("");

  const [selectedEvent, setSelectedEvent] = useState(null);
  const [message, setMessage] = useState("Loading CampusConnect data...");

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      try {
        const savedEventsText =
          localStorage.getItem("campusconnect-events-v2") ??
          localStorage.getItem("campusconnect-events");
        let savedEvents = defaultEvents;

        if (savedEventsText) {
          try {
            const parsed = JSON.parse(savedEventsText);
            if (Array.isArray(parsed) && parsed.length > 0) {
              savedEvents = parsed;
            }
          } catch {
            savedEvents = defaultEvents;
          }
        }

        const savedRegistrations = (() => {
          try {
            return JSON.parse(
              localStorage.getItem("campusconnect-registrations") || "[]"
            );
          } catch {
            return [];
          }
        })();

        const savedAnnouncements = (() => {
          try {
            return JSON.parse(
              localStorage.getItem("campusconnect-announcements") || "[]"
            );
          } catch {
            return [];
          }
        })();

        let { data: eventRows, error: eventsError } = await supabase
          .from("events")
          .select("*")
          .order("event_date", { ascending: true });

        if (eventsError) throw eventsError;

        if (!eventRows || eventRows.length === 0) {
          const eventPayload = savedEvents.map((item) => ({
            title: item.name,
            category: item.category || "Other",
            event_date: item.date,
            venue: item.venue,
            description: item.description || "",
          }));

          const { data: insertedEvents, error: insertEventsError } = await supabase
            .from("events")
            .insert(eventPayload)
            .select();

          if (insertEventsError) throw insertEventsError;

          eventRows = insertedEvents || [];

          const idMap = new Map();
          savedEvents.forEach((oldEvent, index) => {
            if (eventRows[index]) {
              idMap.set(Number(oldEvent.id), Number(eventRows[index].id));
            }
          });

          if (savedRegistrations.length > 0) {
            const registrationPayload = savedRegistrations
              .filter((item) => idMap.has(Number(item.eventId)))
              .map((item) => ({
                event_id: idMap.get(Number(item.eventId)),
                student_name: item.name,
                student_email: String(item.email || "").trim().toLowerCase(),
              }))
              .filter((item) => item.student_name && item.student_email);

            if (registrationPayload.length > 0) {
              const { error: migrateRegistrationsError } = await supabase
                .from("registrations")
                .upsert(registrationPayload, {
                  onConflict: "event_id,student_email",
                  ignoreDuplicates: true,
                });
              if (migrateRegistrationsError) throw migrateRegistrationsError;
            }
          }

          const announcementsToMigrate =
            savedAnnouncements.length > 0
              ? savedAnnouncements
              : defaultAnnouncements;

          if (announcementsToMigrate.length > 0) {
            const announcementPayload = announcementsToMigrate.map((item) => ({
              title: item.title,
              content: item.content,
            }));
            const { error: migrateAnnouncementsError } = await supabase
              .from("announcements")
              .insert(announcementPayload);
            if (migrateAnnouncementsError) throw migrateAnnouncementsError;
          }
        }

        const [{ data: registrationRows, error: registrationsError }, {
          data: announcementRows,
          error: announcementsError,
        }] = await Promise.all([
          supabase.from("registrations").select("*").order("created_at", { ascending: false }),
          supabase.from("announcements").select("*").order("created_at", { ascending: false }),
        ]);

        if (registrationsError) throw registrationsError;
        if (announcementsError) throw announcementsError;

        if (!isMounted) return;

        setEvents(
          (eventRows || []).map((item) => ({
            id: Number(item.id),
            name: item.title,
            date: item.event_date,
            venue: item.venue,
            category: item.category,
            description: item.description || "",
          }))
        );

        setRegistrations(
          (registrationRows || []).map((item) => ({
            id: Number(item.id),
            eventId: Number(item.event_id),
            name: item.student_name,
            email: item.student_email,
          }))
        );

        setAnnouncements(
          (announcementRows || []).map((item) => ({
            id: Number(item.id),
            title: item.title,
            content: item.content,
            date: item.created_at
              ? item.created_at.slice(0, 10)
              : getToday(),
          }))
        );

        setMessage("");
        setIsLoaded(true);
      } catch (error) {
        console.error("CampusConnect data loading failed:", error);
        if (isMounted) {
          setMessage(
            `Could not load data from Supabase: ${error.message || "Unknown error"}. Check your connection and database policies.`
          );
        }
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem("campusconnect-events-v2", JSON.stringify(events));
    }
  }, [events, isLoaded]);

  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem(
        "campusconnect-registrations",
        JSON.stringify(registrations)
      );
    }
  }, [registrations, isLoaded]);

  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem(
        "campusconnect-announcements",
        JSON.stringify(announcements)
      );
    }
  }, [announcements, isLoaded]);

  function resetEventForm() {
    setEventName("");
    setEventDate("");
    setEventVenue("");
    setEventDescription("");
    setEventCategory("Technical");
    setEditingEventId(null);
  }

  // Create or edit an event with validation and save it to Supabase.
  async function handleCreateEvent(event) {
    event.preventDefault();

    if (!eventName.trim() || !eventDate || !eventVenue.trim()) {
      setMessage("Please fill in all event details.");
      return;
    }

    if (eventDate < getToday()) {
      setMessage("Event date cannot be in the past.");
      return;
    }

    const eventDetails = {
      title: eventName.trim(),
      event_date: eventDate,
      venue: eventVenue.trim(),
      category: eventCategory,
      description: eventDescription.trim(),
    };

    try {
      if (editingEventId !== null) {
        const { data, error } = await supabase
          .from("events")
          .update(eventDetails)
          .eq("id", editingEventId)
          .select()
          .single();

        if (error) throw error;

        const updatedEvent = {
          id: Number(data.id),
          name: data.title,
          date: data.event_date,
          venue: data.venue,
          category: data.category,
          description: data.description || "",
        };

        setEvents((previous) =>
          previous.map((item) =>
            item.id === editingEventId ? updatedEvent : item
          )
        );
        setSelectedEvent((previous) =>
          previous?.id === editingEventId ? updatedEvent : previous
        );
        resetEventForm();
        setMessage("Event updated successfully!");
      } else {
        const { data, error } = await supabase
          .from("events")
          .insert(eventDetails)
          .select()
          .single();

        if (error) throw error;

        const newEvent = {
          id: Number(data.id),
          name: data.title,
          date: data.event_date,
          venue: data.venue,
          category: data.category,
          description: data.description || "",
        };

        setEvents((previous) => [...previous, newEvent]);
        resetEventForm();
        setMessage("Event created successfully!");
      }
    } catch (error) {
      console.error("Saving event failed:", error);
      setMessage(`Could not save event: ${error.message || "Please try again."}`);
    }
  }

  function handleEditEvent(event) {
    setEditingEventId(event.id);
    setEventName(event.name);
    setEventDate(event.date);
    setEventVenue(event.venue);
    setEventDescription(event.description || "");
    setEventCategory(event.category);
    setMessage("");

    document.getElementById("manage").scrollIntoView({
      behavior: "smooth",
    });
  }

  // Register a student and save the registration to Supabase.
  async function handleRegistration(event) {
    event.preventDefault();

    const trimmedName = studentName.trim();
    const normalizedEmail = studentEmail.trim().toLowerCase();
    const eventId = Number(selectedEventId);

    if (!trimmedName || !normalizedEmail || !selectedEventId) {
      setMessage("Please complete all registration fields.");
      return;
    }

    if (!events.some((item) => item.id === eventId)) {
      setMessage("Please select a valid event.");
      return;
    }

    const alreadyRegistered = registrations.some(
      (registration) =>
        registration.eventId === eventId &&
        registration.email.toLowerCase() === normalizedEmail
    );

    if (alreadyRegistered) {
      setMessage("This email is already registered for that event.");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("registrations")
        .insert({
          event_id: eventId,
          student_name: trimmedName,
          student_email: normalizedEmail,
        })
        .select()
        .single();

      if (error) {
        if (error.code === "23505") {
          setMessage("This email is already registered for that event.");
          return;
        }
        throw error;
      }

      const newRegistration = {
        id: Number(data.id),
        eventId: Number(data.event_id),
        name: data.student_name,
        email: data.student_email,
      };

      setRegistrations((previous) => [...previous, newRegistration]);
      setStudentName("");
      setStudentEmail("");
      setSelectedEventId("");
      setMessage("Registration successful!");
    } catch (error) {
      console.error("Registration failed:", error);
      setMessage(`Could not complete registration: ${error.message || "Please try again."}`);
    }
  }

    // Publish an announcement and save it to Supabase.
  async function handleCreateAnnouncement(event) {
    event.preventDefault();

    if (!announcementTitle.trim() || !announcementContent.trim()) {
      setMessage("Please enter an announcement title and details.");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("announcements")
        .insert({
          title: announcementTitle.trim(),
          content: announcementContent.trim(),
        })
        .select()
        .single();

      if (error) throw error;

      const newAnnouncement = {
        id: Number(data.id),
        title: data.title,
        content: data.content,
        date: data.created_at ? data.created_at.slice(0, 10) : getToday(),
      };

      setAnnouncements((previous) => [newAnnouncement, ...previous]);
      setAnnouncementTitle("");
      setAnnouncementContent("");
      setMessage("Announcement published successfully!");
    } catch (error) {
      console.error("Publishing announcement failed:", error);
      setMessage(`Could not publish announcement: ${error.message || "Please try again."}`);
    }
  }

    async function handleDeleteEvent(eventId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this event and its registrations?"
    );

    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from("events")
        .delete()
        .eq("id", eventId);

      if (error) throw error;

      setEvents((previous) =>
        previous.filter((event) => event.id !== eventId)
      );
      setRegistrations((previous) =>
        previous.filter((registration) => registration.eventId !== eventId)
      );

      if (selectedEvent?.id === eventId) setSelectedEvent(null);
      if (editingEventId === eventId) resetEventForm();
      if (Number(selectedEventId) === eventId) setSelectedEventId("");

      setMessage("Event deleted successfully.");
    } catch (error) {
      console.error("Deleting event failed:", error);
      setMessage(`Could not delete event: ${error.message || "Please try again."}`);
    }
  }

  function formatDate(dateString) {
    if (!dateString) return "Date to be announced";

    return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  const filteredEvents = events
    .filter((event) => {
      const normalizedSearch = searchTerm.trim().toLowerCase();
      const matchesSearch =
        event.name.toLowerCase().includes(normalizedSearch) ||
        event.venue.toLowerCase().includes(normalizedSearch) ||
        (event.description || "").toLowerCase().includes(normalizedSearch);

      const matchesCategory =
        selectedCategory === "All" ||
        event.category === selectedCategory;

      const today = getToday();
      const matchesTime =
        eventTimeFilter === "All" ||
        (eventTimeFilter === "Upcoming" && event.date >= today) ||
        (eventTimeFilter === "Past" && event.date < today);

      return matchesSearch && matchesCategory && matchesTime;
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div>
      <header className="navbar">
        <h2>{collegeName}</h2>

        <nav>
          <a href="#home">Home</a>
          <a href="#events">Events</a>
          <a href="#manage">Create Event</a>
          <a href="#register">Register</a>
          <a href="#announcements">Announcements</a>
        </nav>
      </header>

      <main>
        <section className="hero" id="home">
          <p>YOUR CAMPUS, CONNECTED</p>
          <h1>
            Every event.
            <br />
            <span>One place.</span>
          </h1>
          <p>
            Discover college events, register to participate,
            and stay updated with campus announcements.
          </p>
          <a className="hero-button" href="#events">
            Explore Events
          </a>
        </section>

        <section className="stats">
          <article>
            <h3>Total Events</h3>
            <p>{events.length}</p>
          </article>

          <article>
            <h3>Registrations</h3>
            <p>{registrations.length}</p>
          </article>

          <article>
            <h3>Announcements</h3>
            <p>{announcements.length}</p>
          </article>
        </section>

        <section id="events" className="events-section">
          <div className="section-heading">
            <p className="section-eyebrow">WHAT'S HAPPENING</p>
            <h2>Explore Events</h2>
            <p>Find your next campus experience.</p>
          </div>

          <div className="event-filters">
            <input
              type="search"
              placeholder="Search by event name or venue..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              aria-label="Search events"
            />

            <select
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
              aria-label="Filter by category"
            >
              <option value="All">All Categories</option>
              <option value="Technical">Technical</option>
              <option value="Cultural">Cultural</option>
              <option value="Workshop">Workshop</option>
              <option value="Sports">Sports</option>
              <option value="Other">Other</option>
            </select>

            <select
              value={eventTimeFilter}
              onChange={(event) => setEventTimeFilter(event.target.value)}
              aria-label="Filter by event date"
            >
              <option value="Upcoming">Upcoming Events</option>
              <option value="All">All Dates</option>
              <option value="Past">Past Events</option>
            </select>
          </div>

          <p className="event-results">
            Showing {filteredEvents.length} of {events.length} events
          </p>

          <div className="event-list">
            {filteredEvents.length > 0 ? (
              filteredEvents.map((event) => {
                const registrationCount = registrations.filter(
                  (registration) => registration.eventId === event.id
                ).length;

                return (
                  <article className="event-card" key={event.id}>
                    <div className="event-card-top">
                      <span
                        className={`category-badge category-${event.category
                          .toLowerCase()
                          .replace(/\s+/g, "-")}`}
                      >
                        {event.category}
                      </span>

                      <span className="event-date">
                        {formatDate(event.date)}
                      </span>
                    </div>

                    <h3>{event.name}</h3>

                    <div className="event-info">
                      <p>
                        <span className="info-icon">📍</span>
                        <span>
                          <strong>Venue</strong>
                          <br />
                          {event.venue}
                        </span>
                      </p>

                      <p>
                        <span className="info-icon">👥</span>
                        <span>
                          <strong>Registrations</strong>
                          <br />
                          {registrationCount} student
                          {registrationCount === 1 ? "" : "s"}
                        </span>
                      </p>
                    </div>

                    <div className="event-actions">
                      <button
                        className="primary-button"
                        type="button"
                        onClick={() => {
                          setSelectedEvent(event);
                          setMessage("");
                        }}
                      >
                        View Details
                      </button>

                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => handleEditEvent(event)}
                      >
                        Edit
                      </button>

                      <button
                        className="delete-button"
                        type="button"
                        onClick={() => handleDeleteEvent(event.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="empty-events">
                <h3>No events found</h3>
                <p>
                  Try another search term or select a different category.
                </p>
              </div>
            )}
          </div>
        </section>

        {selectedEvent && (
          <section id="event-details">
            <h2>Event Details</h2>

            <article className="event-card detail-card">
              <span className="category-badge">
                {selectedEvent.category}
              </span>

              <h3>{selectedEvent.name}</h3>
              <p>Date: {formatDate(selectedEvent.date)}</p>
              <p>Venue: {selectedEvent.venue}</p>
              {selectedEvent.description && (
                <p className="event-description">
                  <strong>About this event</strong>
                  <br />
                  {selectedEvent.description}
                </p>
              )}

              <button
                className="primary-button"
                type="button"
                onClick={() => {
                  setSelectedEventId(String(selectedEvent.id));
                  document.getElementById("register").scrollIntoView({
                    behavior: "smooth",
                  });
                }}
              >
                Register for This Event
              </button>{" "}

              <button
                className="secondary-button"
                type="button"
                onClick={() => setSelectedEvent(null)}
              >
                Close Details
              </button>
            </article>
          </section>
        )}

        <section id="register">
          <h2>Student Registration</h2>
          <p>Enter your details to register for an event.</p>

          <form onSubmit={handleRegistration}>
            <label htmlFor="registrationEvent">Choose Event</label>
            <select
              id="registrationEvent"
              value={selectedEventId}
              onChange={(event) => setSelectedEventId(event.target.value)}
              required
            >
              <option value="">Select an event</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name}
                </option>
              ))}
            </select>

            <label htmlFor="studentName">Student Name</label>
            <input
              id="studentName"
              type="text"
              placeholder="Enter your name"
              value={studentName}
              onChange={(event) => setStudentName(event.target.value)}
              required
            />

            <label htmlFor="studentEmail">Email Address</label>
            <input
              id="studentEmail"
              type="email"
              placeholder="Enter your email"
              value={studentEmail}
              onChange={(event) => setStudentEmail(event.target.value)}
              required
            />

            <button className="primary-button" type="submit">
              Submit Registration
            </button>
          </form>
        </section>

        <section id="manage">
          <h2>
            {editingEventId !== null ? "Edit Event" : "Create an Event"}
          </h2>

          <p>
            {editingEventId !== null
              ? "Update the event details below."
              : "Fill in the details to add a new college event."}
          </p>

          <form onSubmit={handleCreateEvent}>
            <label htmlFor="eventName">Event Name</label>
            <input
              id="eventName"
              type="text"
              placeholder="Enter event name"
              value={eventName}
              onChange={(event) => setEventName(event.target.value)}
              required
            />

            <label htmlFor="eventDate">Event Date</label>
            <input
              id="eventDate"
              type="date"
              min={getToday()}
              value={eventDate}
              onChange={(event) => setEventDate(event.target.value)}
              required
            />

            <label htmlFor="eventVenue">Venue</label>
            <input
              id="eventVenue"
              type="text"
              placeholder="Enter event venue"
              value={eventVenue}
              onChange={(event) => setEventVenue(event.target.value)}
              required
            />

            <label htmlFor="eventDescription">Event Description (optional)</label>
            <textarea
              id="eventDescription"
              placeholder="Describe the event, activities, or who can attend..."
              value={eventDescription}
              onChange={(event) => setEventDescription(event.target.value)}
              rows={4}
              maxLength={1000}
            />

            <label htmlFor="eventCategory">Category</label>
            <select
              id="eventCategory"
              value={eventCategory}
              onChange={(event) => setEventCategory(event.target.value)}
            >
              <option value="Technical">Technical</option>
              <option value="Cultural">Cultural</option>
              <option value="Workshop">Workshop</option>
              <option value="Sports">Sports</option>
              <option value="Other">Other</option>
            </select>

            <button className="primary-button" type="submit">
              {editingEventId !== null ? "Save Changes" : "Create Event"}
            </button>

            {editingEventId !== null && (
              <button
                className="secondary-button"
                type="button"
                onClick={() => {
                  resetEventForm();
                  setMessage("Editing cancelled.");
                }}
              >
                Cancel Edit
              </button>
            )}
          </form>
        </section>

        <section id="announcements">
          <h2>Campus Announcements</h2>
          <p>Stay updated with the latest college news and event notices.</p>

          <form onSubmit={handleCreateAnnouncement}>
            <label htmlFor="announcementTitle">Announcement Title</label>
            <input
              id="announcementTitle"
              type="text"
              placeholder="Enter announcement title"
              value={announcementTitle}
              onChange={(event) => setAnnouncementTitle(event.target.value)}
              required
            />

            <label htmlFor="announcementContent">Announcement Details</label>
            <textarea
              id="announcementContent"
              placeholder="Write your announcement..."
              value={announcementContent}
              onChange={(event) => setAnnouncementContent(event.target.value)}
              rows="4"
              required
            />

            <button className="primary-button" type="submit">
              Publish Announcement
            </button>
          </form>

          {announcements.map((announcement) => (
            <article
              className="event-card announcement-card"
              key={announcement.id}
            >
              <h3>{announcement.title}</h3>
              <p>{announcement.content}</p>
              <p>Published: {formatDate(announcement.date)}</p>
            </article>
          ))}
        </section>

        {message && (
          <p className="status-message" role="status">
            {message}
          </p>
        )}
      </main>

      <footer>
        <p>© 2026 {collegeName} | College Event Management System</p>
      </footer>
    </div>
  );
}

export default App;
