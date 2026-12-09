import { z } from 'zod';

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be an ISO date YYYY-MM-DD');

const urlSchema = z.string().url('Must be a valid URL');

export const ApprovalSchema = z.object({
  by: z.string().min(1),
  basis: z.string().min(1),
});

export const GradeSchema = z.object({
  source: z.literal('iFixit'),
  value: z.number().min(0).max(10).nullable(),
  scale: z.string().min(1),
  rubricVersion: z.string().min(1),
  provisional: z.boolean(),
  confirmed: z.boolean().optional(),
  sourceUrl: urlSchema,
  listUrl: urlSchema,
  methodologyUrl: urlSchema,
  provisionalUrl: urlSchema.optional(),
  history: z
    .object({
      note: z.string().min(1),
      sourceUrl: urlSchema,
      lastChecked: isoDateSchema,
    })
    .optional(),
  note: z.string().optional(),
  lastChecked: isoDateSchema,
});

export const BatteryListingSchema = z.object({
  status: z.enum(['listed', 'not_found', 'unverified']),
  storeName: z.string().min(1).optional(),
  listingUrl: urlSchema.optional(),
  evidence: z.string().min(1),
  sourceUrl: urlSchema,
  entryUrl: z.string().min(1).optional(),
  taskNote: z.string().optional(),
  lastChecked: isoDateSchema,
}).refine(
  (data) => {
    if (data.status === 'listed') {
      return Boolean(data.listingUrl && data.storeName);
    }
    return true;
  },
  {
    message: 'Battery status "listed" requires listingUrl and storeName',
  }
);

export const ToolsSchema = z.object({
  guideId: z.number().int().positive(),
  guidePublisher: z.literal('iFixit'),
  sourceUrl: urlSchema,
  pdfUrl: urlSchema.optional(),
  guideLastUpdated: isoDateSchema.optional(),
  difficulty: z.string().optional(),
  timeEstimate: z.string().optional(),
  required: z.array(z.string().min(1)),
  optional: z.array(z.string().min(1)),
  consumables: z.array(z.string().min(1)),
  complete: z.boolean(),
  reviewNote: z.string().optional(),
  lastChecked: isoDateSchema,
});

export const PhoneRecordSchema = z.object({
  id: z.string().min(1),
  brand: z.string().min(1),
  model: z.string().min(1),
  variant: z.string().min(1),
  market: z.string().min(1).default('Global'),
  silhouette: z.enum(['iphone-15', 'galaxy-s23-ultra', 'generic']),
  approval: ApprovalSchema,
  grade: GradeSchema,
  battery: BatteryListingSchema,
  tools: ToolsSchema,
});

export const CatalogSchema = z.array(PhoneRecordSchema).min(1);

export type Approval = z.infer<typeof ApprovalSchema>;
export type GradeInfo = z.infer<typeof GradeSchema>;
export type BatteryListing = z.infer<typeof BatteryListingSchema>;
export type ToolsInfo = z.infer<typeof ToolsSchema>;
export type PhoneRecord = z.infer<typeof PhoneRecordSchema>;
