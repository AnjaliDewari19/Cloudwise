import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Save, RotateCcw, Info } from "lucide-react";
import "../styles/CreateScenario.css";

const ERP_TRAFFIC = [
  100, 100, 100, 100, 100, 150,
  200, 300, 400, 500, 600, 700,
  700, 600, 500, 400, 300, 200,
  200, 150, 100, 100, 100, 100
];

const FOOD_TRAFFIC = [
  30, 20, 15, 10, 15, 30,
  60, 100, 150, 180, 220, 300,
  350, 300, 250, 220, 280, 400,
  500, 550, 450, 300, 150, 70
];

const EMPTY_TRAFFIC = Array(24).fill(0);

export default function CreateScenario() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    scenario_name: "",
    users: 100,
    hourly_traffic: [...ERP_TRAFFIC],
    storage_gb: 10,
    data_out_gb: 10,
    requires_os_control: false,
    campus_data: false
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function updateField(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value
    }));
  }

  function updateTraffic(index, value) {
    const updatedTraffic = [...form.hourly_traffic];
    updatedTraffic[index] = value;

    updateField("hourly_traffic", updatedTraffic);
  }

  function selectTemplate(template) {
    if (template === "erp") {
      updateField("hourly_traffic", [...ERP_TRAFFIC]);
    } else if (template === "food") {
      updateField("hourly_traffic", [...FOOD_TRAFFIC]);
    } else {
      updateField("hourly_traffic", [...EMPTY_TRAFFIC]);
    }
  }

  function resetForm() {
    setForm({
      scenario_name: "",
      users: 100,
      hourly_traffic: [...ERP_TRAFFIC],
      storage_gb: 10,
      data_out_gb: 10,
      requires_os_control: false,
      campus_data: false
    });

    setMessage("");
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!form.scenario_name.trim()) {
      setError("Please enter a scenario name.");
      return;
    }

    if (
      !Number.isInteger(Number(form.users)) ||
      Number(form.users) <= 0
    ) {
      setError("Please enter a valid number of users.");
      return;
    }

    if (
      form.hourly_traffic.length !== 24 ||
      !form.hourly_traffic.every(
        (value) => Number.isFinite(Number(value)) && Number(value) >= 0
      )
    ) {
      setError("Please enter valid traffic values for all 24 hours.");
      return;
    }

    if (
      !Number.isFinite(Number(form.storage_gb)) ||
      Number(form.storage_gb) < 0 ||
      !Number.isFinite(Number(form.data_out_gb)) ||
      Number(form.data_out_gb) < 0
    ) {
      setError("Storage and data transfer cannot be negative.");
      return;
    }

    const payload = {
      ...form,
      scenario_name: form.scenario_name.trim(),
      users: Number(form.users),
      hourly_traffic: form.hourly_traffic.map(Number),
      storage_gb: Number(form.storage_gb),
      data_out_gb: Number(form.data_out_gb)
    };

    try {
      setLoading(true);

      const response = await fetch(
        "http://localhost:5000/api/scenarios",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save scenario.");
      }

      setMessage("Scenario saved successfully!");

      // Keep the saved scenario ID for the next page.
      const savedId =
        result.scenario?.id ||
        result.scenario?.scenario_id ||
        result.scenario_id ||
        result.id;

      if (savedId) {
        setTimeout(() => {
          navigate("/scenarios", {
            state: { newScenarioId: savedId }
          });
        }, 1000);
      }
    } catch (err) {
      setError(err.message || "Could not connect to the backend.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="create-page">
      <div className="create-heading">
        <div>
          <p className="eyebrow">WORKLOAD CONFIGURATION</p>
          <h1>Create Scenario</h1>
          <p className="subheading">
            Tell us about your application workload to estimate its cloud needs.
          </p>
        </div>

        <button
          type="button"
          className="reset-button"
          onClick={resetForm}
        >
          <RotateCcw size={16} />
          Reset
        </button>
      </div>

      <form onSubmit={handleSubmit} className="scenario-form">

        <section className="form-section">
          <div className="section-heading">
            <span className="section-number">01</span>
            <div>
              <h2>Basic information</h2>
              <p>Give your workload a name and define its user base.</p>
            </div>
          </div>

          <div className="form-grid">
            <label className="form-field">
              Scenario name *
              <input
                type="text"
                placeholder="e.g. College ERP"
                maxLength={100}
                value={form.scenario_name}
                onChange={(e) =>
                  updateField("scenario_name", e.target.value)
                }
                required
              />
            </label>

            <label className="form-field">
              Expected number of users *
              <input
                type="number"
                min="1"
                step="1"
                value={form.users}
                onChange={(e) =>
                  updateField("users", e.target.value)
                }
                required
              />
            </label>
          </div>
        </section>

        <section className="form-section">
          <div className="section-heading">
            <span className="section-number">02</span>
            <div>
              <h2>Traffic configuration</h2>
              <p>Choose a template or customise your hourly traffic.</p>
            </div>
          </div>

          <div className="template-list">
            <button
              type="button"
              className="template-button"
              onClick={() => selectTemplate("erp")}
            >
              College ERP
              <small>Academic day traffic</small>
            </button>

            <button
              type="button"
              className="template-button"
              onClick={() => selectTemplate("food")}
            >
              Food delivery
              <small>Meal-time traffic peaks</small>
            </button>

            <button
              type="button"
              className="template-button"
              onClick={() => selectTemplate("custom")}
            >
              Custom traffic
              <small>Start with zero traffic</small>
            </button>
          </div>

          <div className="info-note">
            <Info size={17} />
            Enter requests per second (RPS) for each hour.
            All 24 values are editable.
          </div>

          <div className="traffic-grid">
            {form.hourly_traffic.map((value, index) => (
              <label className="traffic-field" key={index}>
                <span>{String(index).padStart(2, "0")}:00</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={value}
                  onChange={(e) =>
                    updateTraffic(
                      index,
                      e.target.value === "" ? "" : Number(e.target.value)
                    )
                  }
                  required
                />
              </label>
            ))}
          </div>

          <div className="traffic-summary">
            <span>Peak traffic</span>
            <strong>
              {Math.max(0, ...form.hourly_traffic.map(Number))} RPS
            </strong>
          </div>
        </section>

        <section className="form-section">
          <div className="section-heading">
            <span className="section-number">03</span>
            <div>
              <h2>Storage and data transfer</h2>
              <p>Specify your estimated monthly resource usage.</p>
            </div>
          </div>

          <div className="form-grid">
            <label className="form-field">
              Storage required (GB)
              <input
                type="number"
                min="0"
                step="any"
                value={form.storage_gb}
                onChange={(e) =>
                  updateField("storage_gb", e.target.value)
                }
                required
              />
            </label>

            <label className="form-field">
              Monthly data transfer out (GB)
              <input
                type="number"
                min="0"
                step="any"
                value={form.data_out_gb}
                onChange={(e) =>
                  updateField("data_out_gb", e.target.value)
                }
                required
              />
            </label>
          </div>
        </section>

        <section className="form-section">
          <div className="section-heading">
            <span className="section-number">04</span>
            <div>
              <h2>Special requirements</h2>
              <p>Tell us about your infrastructure and data restrictions.</p>
            </div>
          </div>

          <label className="requirement-option">
            <input
              type="checkbox"
              checked={form.requires_os_control}
              onChange={(e) =>
                updateField("requires_os_control", e.target.checked)
              }
            />
            <span>
              <strong>OS-level control required</strong>
              <small>
                My application needs control over the operating system.
              </small>
            </span>
          </label>

          <label className="requirement-option">
            <input
              type="checkbox"
              checked={form.campus_data}
              onChange={(e) =>
                updateField("campus_data", e.target.checked)
              }
            />
            <span>
              <strong>Data must stay on campus</strong>
              <small>
                My workload has a campus data-location restriction.
              </small>
            </span>
          </label>
        </section>

        {error && <div className="form-error">{error}</div>}
        {message && <div className="form-success">{message}</div>}

        <div className="form-actions">
          <button
            type="button"
            className="cancel-button"
            onClick={resetForm}
          >
            Clear form
          </button>

          <button
            type="submit"
            className="submit-button"
            disabled={loading}
          >
            <Save size={17} />
            {loading ? "Saving..." : "Save scenario"}
          </button>
        </div>

      </form>
    </div>
  );
}
