import { z } from 'zod';

/**
 * The structured proposal the model must return. Passed to the API as
 * `output_config.format`, so the reply is constrained to this shape and the
 * SDK parses it into `parsed_output`. Keep constraints out of this schema
 * (the API does not enforce min/max); check business rules in code.
 */
export const milestoneSchema = z.object({
  title: z.string().describe('Short milestone name, for example "Design system and components".'),
  days: z.number().int().describe('Estimated working days for this milestone.'),
  price: z.number().describe('Price for this milestone in USD.'),
});

export const proposalSchema = z.object({
  summary: z.string().describe('Two to four sentences describing the engagement and the outcome.'),
  scope: z.array(z.string()).describe('Deliverables included in the price.'),
  milestones: z.array(milestoneSchema).describe('Ordered milestones with days and price.'),
  totalPrice: z.number().describe('Total price in USD. Equal to the sum of milestone prices.'),
  assumptions: z.array(z.string()).describe('What the client must provide or accept.'),
  risks: z.array(z.string()).describe('Risks to scope, timeline or budget.'),
});

export type Milestone = z.infer<typeof milestoneSchema>;
export type Proposal = z.infer<typeof proposalSchema>;
