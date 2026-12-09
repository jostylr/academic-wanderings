import { latitudeNorth } from "./taylor-models.mjs";

const lab = document.getElementById("latitude-lab");
const latitude = lab.querySelector("#latitude");
const longitudeStep = lab.querySelector("#longitude-step");
const show = (id, text) => { lab.querySelector(`#${id}`).textContent = text; };

function update() {
  const t = longitudeStep.valueAsNumber;
  const north = latitudeNorth(latitude.valueAsNumber, t);
  lab.querySelector("#latitude-value").value = latitude.value + "°";
  lab.querySelector("#step-value").value = t.toFixed(2) + " rad";
  show("north-exact", north.exact.toFixed(9));
  show("north-taylor", north.taylor.toFixed(9));
  show("north-covariant", north.covariant.toFixed(9));
  show("north-limit", north.limit.toFixed(6));
  show("north-measured", north.measured.toFixed(6));
}

latitude.addEventListener("input", update);
longitudeStep.addEventListener("input", update);
update();
lab.hidden = false;
