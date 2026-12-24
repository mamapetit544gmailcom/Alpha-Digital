// Change l'exemple de site affiché en haut de l'accueil.
const exampleButtons = document.querySelectorAll("[data-example]");

for (const button of exampleButtons) {
  button.addEventListener("click", () => {
    for (const other of exampleButtons) {
      const selected = other === button;
      other.setAttribute("aria-pressed", String(selected));
      document.getElementById(`example-${other.dataset.example}`).hidden = !selected;
    }
  });
}
