// ASSUMPTIONS (editable; shown to the user). Not measured figures.
export const COST = {
  phone: 12000, // shared Android phone per school, INR
  phoneYears: 3,
  dataPerChild: 0, // offline; Bhashini free
  appMin: 1.5, // teacher minutes per check with the app
  paperMin: 4, // teacher minutes per paper check
  teacherPerHour: 400, // INR
  printPerRound: 5, // INR per child per round
  survey: 150, // INR per child, external evaluator survey
  rounds: 3, // checks per child per year
};

export interface CostPerChild {
  app: number;
  paper: number;
  survey: number;
}

/** INR per child per year. `children` = children sharing the one phone. */
export function costPerChild(children: number, c = COST): CostPerChild {
  const time = (min: number) => (min / 60) * c.teacherPerHour * c.rounds;
  return {
    app: c.phone / c.phoneYears / Math.max(1, children) + c.dataPerChild + time(c.appMin),
    paper: c.printPerRound * c.rounds + time(c.paperMin),
    survey: c.survey,
  };
}

export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
