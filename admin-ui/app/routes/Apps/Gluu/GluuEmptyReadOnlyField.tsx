import { useMemo } from 'react'
import { FormGroup } from 'Components'
import GluuLabel from 'Routes/Apps/Gluu/GluuLabel'
import GluuNoDataText from 'Routes/Apps/Gluu/GluuNoDataText'
import getThemeColor from '@/context/theme/config'
import { DEFAULT_THEME } from '@/context/theme/constants'
import { useTheme } from '@/context/theme/themeContext'
import { useStyles } from './styles/GluuEmptyReadOnlyField.style'

type GluuEmptyReadOnlyFieldProps = {
  label: string
  doc_category?: string
  doc_entry?: string
}

const GluuEmptyReadOnlyField = ({
  label,
  doc_category,
  doc_entry,
}: GluuEmptyReadOnlyFieldProps) => {
  const { state } = useTheme()
  const themeColors = useMemo(() => getThemeColor(state?.theme ?? DEFAULT_THEME), [state?.theme])
  const { classes } = useStyles({ themeColors })

  return (
    <FormGroup className={classes.field}>
      <GluuLabel label={label} size={12} doc_category={doc_category} doc_entry={doc_entry} />
      <div className={classes.emptyReadOnlyBox}>
        <GluuNoDataText />
      </div>
    </FormGroup>
  )
}

export default GluuEmptyReadOnlyField
