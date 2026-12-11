import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva } from 'class-variance-authority';

const buttonVariants = cva('button', {
  variants: { variant: { primary: 'button-primary', outline: 'button-outline', icon: 'button-icon' } },
  defaultVariants: { variant: 'primary' },
});

// Shadcn Base UI button pattern, styled with ReturnIQ's tokens.
export function Button({ variant, className, ...props }) {
  return <ButtonPrimitive className={buttonVariants({ variant, className })} {...props} />;
}
