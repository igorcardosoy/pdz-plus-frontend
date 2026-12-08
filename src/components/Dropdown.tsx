import { Children, isValidElement, ReactElement, ReactNode } from 'react';
import Option, { DropdownOption } from './Option';

interface DropdownProps {
  title: string;
  selectedValue: DropdownOption['value'];
  children: ReactNode;
}

const Dropdown = ({ children, title, selectedValue }: DropdownProps) => {
  const getOptionChildren = () => {
    return Children.toArray(children).filter(
      (child): child is ReactElement => isValidElement(child) && child.type === Option
    ) as ReactElement[];
  };

  const optionChildren = getOptionChildren();

  if (process.env.NODE_ENV === 'development' && optionChildren.length !== Children.count(children)) {
    console.warn('Dropdown: Apenas componentes Option são permitidos como children');
  }

  return (
    <div className='mt-4 flex w-full max-w-xl items-center justify-between gap-3 sm:justify-center'>
      <p className='text-sm text-center sm:text-base'>
        <span className='font-semibold'>{title}</span>
      </p>
      <div className='dropdown dropdown-end'>
        <div
          tabIndex={0}
          role='button'
          className='btn min-h-11 max-w-[70vw] m-0 px-3 sm:px-4'
        >
          {(() => {
            const selectedChild = optionChildren.find(child => (child.props as any).value === selectedValue);
            return selectedChild ? (selectedChild.props as any).label : 'Selecione';
          })()}
        </div>
        <ul
          tabIndex={0}
          className='dropdown-content menu bg-base-100 rounded-box z-[20] w-56 max-w-[calc(100vw-2rem)] p-2 shadow'
        >
          {optionChildren}
        </ul>
      </div>
    </div>
  );
};

export default Dropdown;
