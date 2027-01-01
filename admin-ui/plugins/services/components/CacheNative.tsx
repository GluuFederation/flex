import { FormGroup } from 'Components'
import { useTranslation } from 'react-i18next'
import GluuInputRow from 'Routes/Apps/Gluu/GluuInputRow'
import GluuLabel from 'Routes/Apps/Gluu/GluuLabel'
import GluuToggleRow from 'Routes/Apps/Gluu/GluuToggleRow'
import { CACHE } from 'Utils/ApiResources'
import { getFieldPlaceholder } from '@/utils/placeholderUtils'
import type { CacheSubComponentBaseProps } from './types'

const CacheNative = ({ formik, classes, isDark, disabled }: CacheSubComponentBaseProps) => {
  const { t } = useTranslation()
  return (
    <div className={classes.sectionGrid}>
      <div className={classes.fieldItem}>
        <GluuInputRow
          label="fields.default_put_expiration"
          name="nativeDefaultPutExpiration"
          type="number"
          lsize={12}
          rsize={12}
          formik={formik}
          value={formik.values.nativeDefaultPutExpiration}
          doc_category={CACHE}
          doc_entry="defaultPutExpiration"
          isDark={isDark}
          disabled={disabled}
          placeholder={getFieldPlaceholder(t, 'fields.default_put_expiration')}
        />
      </div>
      <div className={classes.fieldItem}>
        <GluuInputRow
          label="fields.default_cleanup_batch_size"
          name="defaultCleanupBatchSize"
          type="number"
          lsize={12}
          rsize={12}
          formik={formik}
          value={formik.values.defaultCleanupBatchSize}
          doc_category={CACHE}
          doc_entry="defaultCleanupBatchSize"
          isDark={isDark}
          disabled={disabled}
          placeholder={getFieldPlaceholder(t, 'fields.default_cleanup_batch_size')}
        />
      </div>
      <div className={classes.fieldItem}>
        <FormGroup>
          <GluuLabel
            label="fields.delete_expired_on_get_request"
            htmlFor="deleteExpiredOnGetRequest"
            size={12}
            isDark={isDark}
            doc_category={CACHE}
            doc_entry="deleteExpiredOnGetRequest"
          />
          <GluuToggleRow
            isLabelVisible={false}
            label="fields.delete_expired_on_get_request"
            name="deleteExpiredOnGetRequest"
            lsize={12}
            rsize={12}
            formik={formik}
            value={formik.values.deleteExpiredOnGetRequest}
            doc_category={CACHE}
            doc_entry="deleteExpiredOnGetRequest"
            isDark={isDark}
            disabled={disabled}
          />
        </FormGroup>
      </div>
    </div>
  )
}

export default CacheNative
