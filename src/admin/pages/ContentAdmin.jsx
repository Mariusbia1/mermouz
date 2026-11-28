import React, { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  ImagePlus,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { defaultSiteContent } from "../../data/siteContent";
import {
  getSiteContent,
  saveSiteContent,
  uploadProfilePhoto,
} from "../../lib/portfolioApi";

export default function ContentAdmin() {
  const [content, setContent] = useState(defaultSiteContent);
  const [status, setStatus] = useState("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [openSection, setOpenSection] = useState("profile");
  useEffect(() => {
    getSiteContent()
      .then(setContent)
      .catch(() => {});
  }, []);

  function formatSaveError(err) {
    const msg = err?.message || "";
    if (msg.includes("row-level security")) {
      return "Droits administrateur refusés par Supabase (RLS). Exécutez le script supabase/admin-and-analytics.sql dans le SQL Editor de Supabase puis réessayez.";
    }
    return msg || "Une erreur est survenue. Vérifiez la configuration Supabase.";
  }

  function setSection(section, key, value) {
    setContent((current) => ({
      ...current,
      [section]: { ...current[section], [key]: value },
    }));
  }
  function updateExperience(index, key, value) {
    const experiences = content.cv.experiences.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [key]: value } : item,
    );
    setSection("cv", "experiences", experiences);
  }
  function updateEducation(index, key, value) {
    const education = content.cv.education.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [key]: value } : item,
    );
    setSection("cv", "education", education);
  }
  function updateSkill(index, key, value) {
    const skills = content.cv.skills.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [key]: value } : item,
    );
    setSection("cv", "skills", skills);
  }
  async function upload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setStatus("saving");
    setErrorMessage("");
    try {
      const photoUrl = await uploadProfilePhoto(file);
      setSection("profile", "photoUrl", photoUrl);
      setStatus("idle");
    } catch (err) {
      setErrorMessage(formatSaveError(err));
      setStatus("error");
    }
  }
  async function submit(event) {
    event.preventDefault();
    setStatus("saving");
    setErrorMessage("");
    try {
      await saveSiteContent(content);
      setStatus("saved");
      window.setTimeout(() => setStatus("idle"), 1800);
    } catch (err) {
      setErrorMessage(formatSaveError(err));
      setStatus("error");
    }
  }

  function updateStat(index, key, value) {
    const currentStats = content.home.stats || defaultSiteContent.home.stats;
    const nextStats = currentStats.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [key]: value } : item,
    );
    setSection("home", "stats", nextStats);
  }

  return (
    <>
      <header className="admin-page-head">
        <div>
          <span>CONTENUS DU SITE</span>
          <h1>Gérer votre portfolio</h1>
          <p>Modifiez votre identité, vos textes, vos réseaux et votre CV.</p>
        </div>
      </header>
      <nav className="admin-content-tabs" aria-label="Pages à modifier">
        {[
          ["profile", "Profil"],
          ["social", "Réseaux"],
          ["home", "Accueil"],
          ["about", "À propos"],
          ["experiences", "CV Expériences"],
          ["education", "CV Formations"],
          ["skills", "CV Compétences"],
        ].map(([value, label]) => (
          <button
            type="button"
            className={openSection === value ? "active" : ""}
            onClick={() => setOpenSection(value)}
            key={value}
          >
            {label}
          </button>
        ))}
      </nav>
      <form className="admin-content-form" onSubmit={submit}>
        <section
          className={openSection === "profile" ? "" : "admin-tab-hidden"}
        >
          <div className="admin-form-section-title">
            <span>IDENTITÉ</span>
            <h2>Profil et photo</h2>
            <button
              type="button"
              className="admin-section-toggle"
              onClick={() =>
                setOpenSection(openSection === "profile" ? "" : "profile")
              }
            >
              <ChevronDown />
            </button>
          </div>
          <div className="admin-form-fields two">
            <div className="admin-photo-editor">
              {content.profile.photoUrl ? (
                <img src={content.profile.photoUrl} alt="Photo de profil" />
              ) : (
                <div className="admin-photo-placeholder">Aucune photo</div>
              )}
              <label>
                <ImagePlus />{" "}
                {content.profile.photoUrl
                  ? "Remplacer la photo"
                  : "Ajouter une photo"}
                <input type="file" accept="image/*" onChange={upload} />
              </label>
            </div>
            <div>
              <label>
                Nom complet
                <input
                  value={content.profile.fullName}
                  onChange={(e) =>
                    setSection("profile", "fullName", e.target.value)
                  }
                />
              </label>
            </div>
            <label>
              Localisation
              <input
                value={content.profile.location}
                onChange={(e) =>
                  setSection("profile", "location", e.target.value)
                }
              />
            </label>
            <label>
              Poste actuel
              <input
                value={content.profile.job}
                onChange={(e) => setSection("profile", "job", e.target.value)}
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={content.profile.email}
                onChange={(e) => setSection("profile", "email", e.target.value)}
              />
            </label>
            <label>
              Numéro WhatsApp
              <input
                value={content.profile.whatsapp}
                onChange={(e) =>
                  setSection("profile", "whatsapp", e.target.value)
                }
              />
            </label>
          </div>
        </section>
        <section className={openSection === "social" ? "" : "admin-tab-hidden"}>
          <div className="admin-form-section-title">
            <span>RÉSEAUX SOCIAUX</span>
            <h2>Vos liens</h2>
            <button
              type="button"
              className="admin-section-toggle"
              onClick={() =>
                setOpenSection(openSection === "social" ? "" : "social")
              }
            >
              <ChevronDown />
            </button>
          </div>
          <div className="admin-form-fields two">
            {Object.entries(content.social).map(([key, value]) => (
              <label key={key}>
                {key}
                <input
                  type="url"
                  value={value}
                  onChange={(e) => setSection("social", key, e.target.value)}
                  placeholder="https://"
                />
              </label>
            ))}
          </div>
        </section>
        <section className={openSection === "home" ? "" : "admin-tab-hidden"}>
          <div className="admin-form-section-title">
            <span>ACCUEIL</span>
            <h2>Message principal</h2>
            <button
              type="button"
              className="admin-section-toggle"
              onClick={() =>
                setOpenSection(openSection === "home" ? "" : "home")
              }
            >
              <ChevronDown />
            </button>
          </div>
          <div className="admin-form-fields">
            {[
              ["titleLine1", "Titre — ligne 1"],
              ["titleLine2", "Titre — ligne 2"],
              ["titleLine3", "Titre — ligne 3"],
              ["titleAccent", "Mot mis en valeur (en bleu)"],
              ["lead", "Phrase d’accroche"],
              ["description", "Description"],
            ].map(([key, label]) => (
              <label key={key}>
                {label}
                <textarea
                  value={content.home[key] || ""}
                  onChange={(e) => setSection("home", key, e.target.value)}
                />
              </label>
            ))}
          </div>
          <div className="admin-stats-editor">
            <h3>Chiffres clés de l’accueil</h3>
            <div className="admin-repeat-list">
              {(content.home.stats || defaultSiteContent.home.stats).map(
                (stat, index) => (
                  <article key={index}>
                    <input
                      placeholder="Valeur (ex: +40)"
                      value={stat.value || ""}
                      onChange={(e) =>
                        updateStat(index, "value", e.target.value)
                      }
                    />
                    <input
                      placeholder="Titre (ex: Projets livrés)"
                      value={stat.label || ""}
                      onChange={(e) =>
                        updateStat(index, "label", e.target.value)
                      }
                    />
                    <input
                      placeholder="Sous-texte"
                      value={stat.detail || ""}
                      onChange={(e) =>
                        updateStat(index, "detail", e.target.value)
                      }
                    />
                  </article>
                ),
              )}
            </div>
          </div>
        </section>
        <section className={openSection === "about" ? "" : "admin-tab-hidden"}>
          <div className="admin-form-section-title">
            <span>À PROPOS</span>
            <h2>Votre histoire</h2>
            <button
              type="button"
              className="admin-section-toggle"
              onClick={() =>
                setOpenSection(openSection === "about" ? "" : "about")
              }
            >
              <ChevronDown />
            </button>
          </div>
          <div className="admin-form-fields">
            {Object.entries(content.about).map(([key, value]) => (
              <label key={key}>
                {key}
                <textarea
                  value={value}
                  onChange={(e) => setSection("about", key, e.target.value)}
                />
              </label>
            ))}
          </div>
        </section>
        <section
          className={`admin-content-wide ${openSection === "experiences" ? "" : "admin-tab-hidden"}`}
        >
          <div className="admin-form-section-title">
            <span>CV</span>
            <h2>Expériences</h2>
            <button
              type="button"
              className="admin-section-toggle"
              onClick={() =>
                setOpenSection(
                  openSection === "experiences" ? "" : "experiences",
                )
              }
            >
              <ChevronDown />
            </button>
            <button
              type="button"
              className="admin-inline-add"
              onClick={() =>
                setSection("cv", "experiences", [
                  ...content.cv.experiences,
                  {
                    period: "",
                    role: "",
                    company: "",
                    place: "",
                    description: "",
                    current: false,
                  },
                ])
              }
            >
              <Plus /> Ajouter
            </button>
          </div>
          <div className="admin-repeat-list">
            {content.cv.experiences.map((item, index) => (
              <article key={index}>
                {["period", "role", "company", "place", "description"].map(
                  (key) => (
                    <label key={key}>
                      {key}
                      <input
                        value={item[key]}
                        onChange={(e) =>
                          updateExperience(index, key, e.target.value)
                        }
                      />
                    </label>
                  ),
                )}
                <label className="admin-check">
                  <input
                    type="checkbox"
                    checked={item.current}
                    onChange={(e) =>
                      updateExperience(index, "current", e.target.checked)
                    }
                  />{" "}
                  Expérience actuelle
                </label>
                <button
                  type="button"
                  className="admin-remove"
                  onClick={() =>
                    setSection(
                      "cv",
                      "experiences",
                      content.cv.experiences.filter((_, i) => i !== index),
                    )
                  }
                >
                  <Trash2 /> Retirer
                </button>
              </article>
            ))}
          </div>
        </section>
        <section
          className={`admin-content-wide ${openSection === "education" ? "" : "admin-tab-hidden"}`}
        >
          <div className="admin-form-section-title">
            <span>CV</span>
            <h2>Formations</h2>
            <button
              type="button"
              className="admin-section-toggle"
              onClick={() =>
                setOpenSection(openSection === "education" ? "" : "education")
              }
            >
              <ChevronDown />
            </button>
            <button
              type="button"
              className="admin-inline-add"
              onClick={() =>
                setSection("cv", "education", [
                  ...content.cv.education,
                  { period: "", title: "", school: "", place: "" },
                ])
              }
            >
              <Plus /> Ajouter
            </button>
          </div>
          <div className="admin-repeat-list">
            {content.cv.education.map((item, index) => (
              <article key={index}>
                {["period", "title", "school", "place"].map((key) => (
                  <label key={key}>
                    {key}
                    <input
                      value={item[key]}
                      onChange={(e) =>
                        updateEducation(index, key, e.target.value)
                      }
                    />
                  </label>
                ))}
                <button
                  type="button"
                  className="admin-remove"
                  onClick={() =>
                    setSection(
                      "cv",
                      "education",
                      content.cv.education.filter((_, i) => i !== index),
                    )
                  }
                >
                  <Trash2 /> Retirer
                </button>
              </article>
            ))}
          </div>
        </section>
        <section
          className={`admin-content-wide ${openSection === "skills" ? "" : "admin-tab-hidden"}`}
        >
          <div className="admin-form-section-title">
            <span>CV</span>
            <h2>Compétences</h2>
            <button
              type="button"
              className="admin-inline-add"
              onClick={() =>
                setSection("cv", "skills", [
                  ...content.cv.skills,
                  { title: "", text: "" },
                ])
              }
            >
              <Plus /> Ajouter
            </button>
          </div>
          <div className="admin-repeat-list">
            {content.cv.skills.map((item, index) => (
              <article key={index}>
                <label>
                  Compétence
                  <input
                    value={item.title}
                    onChange={(event) =>
                      updateSkill(index, "title", event.target.value)
                    }
                  />
                </label>
                <label>
                  Description
                  <input
                    value={item.text}
                    onChange={(event) =>
                      updateSkill(index, "text", event.target.value)
                    }
                  />
                </label>
                <button
                  type="button"
                  className="admin-remove"
                  onClick={() =>
                    setSection(
                      "cv",
                      "skills",
                      content.cv.skills.filter(
                        (_, itemIndex) => itemIndex !== index,
                      ),
                    )
                  }
                >
                  <Trash2 /> Retirer
                </button>
              </article>
            ))}
          </div>
        </section>
        {status === "error" && (
          <p className="admin-data-message error" role="alert">
            {errorMessage ||
              "Une erreur est survenue. Vérifiez la configuration Supabase."}
          </p>
        )}
        <button
          className="admin-save-content"
          type="submit"
          disabled={status === "saving"}
        >
          {status === "saved" ? (
            <>
              <Check /> Modifications enregistrées
            </>
          ) : (
            <>
              <Save />{" "}
              {status === "saving"
                ? "Enregistrement"
                : "Enregistrer les modifications"}
            </>
          )}
        </button>
      </form>
    </>
  );
}
