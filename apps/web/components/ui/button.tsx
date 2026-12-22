import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border bg-clip-padding text-sm font-semibold whitespace-nowrap transition-all duration-200 ease-[cubic-bezier(.2,.8,.2,1)] outline-none select-none backdrop-blur-md focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 hover:-translate-y-px active:not-aria-[haspopup]:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-black/15 bg-[#0b0b0c] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_14px_-4px_rgba(10,10,12,0.28)] hover:bg-neutral-800",
        outline:
          "border-black/12 bg-white/75 text-neutral-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_2px_8px_-3px_rgba(10,10,12,0.08)] hover:border-black/25 hover:bg-white",
        secondary:
          "border-black/8 bg-neutral-100/85 text-neutral-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] hover:bg-neutral-200/80",
        ghost:
          "border-transparent bg-transparent text-neutral-700 hover:bg-black/[0.05] hover:text-neutral-950",
        destructive:
          "border-destructive/25 bg-destructive/10 text-destructive hover:bg-destructive/20",
        link: "border-transparent bg-transparent text-neutral-950 underline-offset-4 hover:underline backdrop-blur-none",
      },
      size: {
        default:
          "h-9 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-6 gap-1 px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 px-3 text-[0.8125rem]",
        lg: "h-11 gap-2 px-6 text-[15px]",
        icon: "size-9",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
