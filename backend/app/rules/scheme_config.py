"""Scheme amounts and thresholds.

!!! VERIFY WITH AIC BEFORE THE DEMO !!!
Every number below must be checked on the official pages (aic.sg, supportgowhere.gov.sg)
by Member C. Write the date you checked next to each one.
"""

SCHEMES = {
    "hcg": {
        "name": "Home Caregiving Grant (HCG)",
        "amount_text": "Up to S$600 a month (from April 2026)",   # VERIFY - checked: 9/12/26 https://www.aic.sg/financial-assistance/home-caregiving-grant
        "min_adl_help": 3,                                         # VERIFY - checked 9/12/26
        "max_income_per_person": 3600,                             # VERIFY - checked 9/12/26
        "citizenship": ["SC", "PR"],                               # VERIFY - checked 9/12/26
        "next_steps": "Ask the doctor or a care provider for a Functional Assessment Report (FAR) "
                      "showing help needed with 3 or more daily activities. Then apply online on "
                      "the AIC website. Payments go into a bank account each month.",
        "link": "https://www.aic.sg/financial-assistance/home-caregiving-grant",  # VERIFY exact page - checked 9/12/26
    },
    "ctg": {
        "name": "Caregivers Training Grant (CTG)",
        "amount_text": "S$200 a year for approved caregiver training courses",  # VERIFY - checked 9/12/26 https://www.aic.sg/financial-assistance/caregivers-training-grant
        "min_age": 65,                                                         # VERIFY - Clarification: this grant is for caregivers and not for elderlies
        "next_steps": "Choose an approved caregiver course (for example on dementia care or safe "
                      "transfers). The course provider applies the grant when you register.",
        "link": "https://www.aic.sg/financial-assistance/caregivers-training-grant",  # VERIFY exact page - checked 9/12/26
    },
    "smf": {
        "name": "Seniors' Mobility and Enabling Fund (SMF)",
        "amount_text": "Subsidies for mobility aids and home healthcare items",  # VERIFY - checked 9/12/26 https://www.aic.sg/Financial-Assistance/Seniors-Mobility-and-Enabling-Fund---Mobility-and-Assistive-Devices
        "min_age": 60,                                                          # VERIFY - checked 9/12/26
        "max_income_per_person": 2300,                                          # VERIFY - checked 9/12/26
        "citizenship": ["SC", "PR"],                                                  # VERIFY - checked 9/12/26
        "residence": "Not living in nursing home or MSF home",
        "next_steps": "Ask a therapist, polyclinic or hospital to assess what aids are needed "
                      "(for example a wheelchair or shower chair). They submit the application.",
        "link": "https://www.aic.sg/Financial-Assistance/Seniors-Mobility-and-Enabling-Fund---Mobility-and-Assistive-Devices",  # VERIFY - checked 9/12/26
    },
    "mdw_levy": {
        "name": "Migrant Domestic Worker (MDW) Levy Concession",
        "amount_text": "Lower monthly levy if you hire a helper to care for her",  # VERIFY - checked 9/12/26 https://www.mom.gov.sg/passes-and-permits/work-permit-for-foreign-domestic-worker/foreign-domestic-worker-levy/levy-concession
        "min_age": 67,
        "citizenship": ["SC", "PR"],                                                    # VERIFY - checked 9/12/26
        "next_steps": "Get a Functional Assessment Report, then apply through AIC before or "
                      "after hiring a helper.",
        "link": "https://www.mom.gov.sg/passes-and-permits/work-permit-for-foreign-domestic-worker/foreign-domestic-worker-levy/levy-concession",
    },
}
