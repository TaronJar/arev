import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

const badgeVariants = cva(
  'inline-flex max-w-full items-center whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-medium leading-tight transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-white/[0.07] text-[#c9c5be]',
        secondary: 'bg-white/[0.055] text-[#aaa6a0]',
        outline: 'border border-white/10 bg-transparent text-[#aaa6a0]',
        quality: 'bg-emerald-400/[0.09] text-[#91c59a]',
        voice: 'bg-[#d69a57]/[0.09] text-[#d8aa78]',
        destructive: 'bg-red-400/10 text-red-300'
      }
    },
    defaultVariants: { variant: 'default' }
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
