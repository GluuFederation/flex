import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import { GluuSummaryCard } from '@/components/GluuSummaryCard'

const classes = { summary: 'summary', summaryText: 'summaryText', summaryValue: 'summaryValue' }

const renderCard = (value: number | null, text = 'Active Users') =>
  render(<GluuSummaryCard text={text} value={value} classes={classes} />, {
    wrapper: AppTestWrapper,
  })

describe('GluuSummaryCard', () => {
  it('renders the label text', () => {
    renderCard(42)
    expect(screen.getByText('Active Users')).toBeInTheDocument()
  })

  it('renders a numeric value', () => {
    renderCard(42)
    expect(screen.getByText('42')).toBeInTheDocument()
  })

  it('renders zero as a value rather than the dash fallback', () => {
    renderCard(0)
    expect(screen.getByText('0')).toBeInTheDocument()
    expect(screen.queryByText('—')).not.toBeInTheDocument()
  })

  it('paints the value in the given colour', () => {
    render(<GluuSummaryCard text="Failed" value="1,234" valueColor="red" classes={classes} />, {
      wrapper: AppTestWrapper,
    })
    expect(screen.getByText('1,234')).toHaveStyle({ color: 'rgb(255, 0, 0)' })
  })

  it('renders the em-dash fallback when the value is null', () => {
    renderCard(null)
    expect(screen.getByText('—')).toBeInTheDocument()
  })

  it('shows the explanation when the help icon is hovered', async () => {
    render(
      <GluuSummaryCard text="Attempts" value={5} tooltip="All sign-ins." classes={classes} />,
      { wrapper: AppTestWrapper },
    )
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    await userEvent.hover(screen.getByRole('img', { name: 'All sign-ins.' }))

    expect(await screen.findByRole('tooltip')).toHaveTextContent('All sign-ins.')
  })

  it('opens the explanation from the keyboard', async () => {
    render(
      <GluuSummaryCard text="Attempts" value={5} tooltip="All sign-ins." classes={classes} />,
      { wrapper: AppTestWrapper },
    )

    await userEvent.tab()

    expect(screen.getByRole('img', { name: 'All sign-ins.' })).toHaveFocus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('All sign-ins.')
  })

  it('keeps the help icon on the same line as the last word', () => {
    render(
      <GluuSummaryCard
        text="Authorization Code Tokens"
        value={5}
        tooltip="Tokens from the code grant."
        classes={classes}
      />,
      { wrapper: AppTestWrapper },
    )
    const icon = screen.getByRole('img', { name: 'Tokens from the code grant.' })

    expect(icon.parentElement).toHaveTextContent(/^Tokens$/)
    expect(icon.parentElement).toHaveStyle({ whiteSpace: 'nowrap' })
  })

  it('lets a long slashed label break after the slash', () => {
    render(
      <GluuSummaryCard
        text="Falhas de autenticação/abandonos"
        value={5}
        tooltip="Falhas."
        classes={classes}
      />,
      { wrapper: AppTestWrapper },
    )
    const icon = screen.getByRole('img', { name: 'Falhas.' })

    expect(icon.parentElement).toHaveTextContent(/^abandonos$/)
    expect(icon.parentElement?.previousSibling?.nodeName).toBe('WBR')
  })

  it('shows no help icon without an explanation', () => {
    renderCard(42)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})
