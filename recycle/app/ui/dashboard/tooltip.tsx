import styles from './tooltip.module.css'


interface TooltipProps {
    text : string;
    children: React.ReactNode
 
 }
   
 
   const Tooltip = ({ text, children } : TooltipProps) => {
     return (
       <div className={styles.tooltipContainer}>
         {children}
         {text && <span className={styles.tooltipText} style={{ whiteSpace: 'pre-line' }}>{text}</span>}
        </div>
     );
   };
   
   export default Tooltip
  
   