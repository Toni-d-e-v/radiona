import { Children, cloneElement, isValidElement } from 'react';
import { cn } from '@/lib/cn';

/**
 * Minimal `asChild` implementation: merges our props onto the single child
 * element instead of rendering a wrapper. Lets `<Button asChild><Link/></Button>`
 * produce a real anchor.
 */
export function Slot({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLElement> & { children?: React.ReactNode }) {
  const child = Children.only(children);
  if (!isValidElement<React.HTMLAttributes<HTMLElement>>(child)) return null;

  return cloneElement(child, {
    ...props,
    ...child.props,
    className: cn(className, child.props.className),
  });
}
