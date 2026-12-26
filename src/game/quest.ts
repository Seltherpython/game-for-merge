/** Story state machine: salvage, meet Naila, camp, face the village, lift the curse. */
export type Stage = "salvage" | "signal" | "camp" | "village" | "done";

export class Quest {
  stage: Stage = "salvage";
  health = 100;
  hasFire = false;
  campLit = false;
  lanternsLit = false;

  title(): string {
    switch (this.stage) {
      case "salvage":
        return "Stranded: salvage the crates from the wreck";
      case "signal":
        return "Stranded: a signal glints from the north rock";
      case "camp":
        return "With Naila: light a fire at the camp site";
      case "village":
        return "The cursed village: light the lanterns and survive the wraiths";
      case "done":
        return "The curse is broken. The village is yours.";
    }
  }
}
