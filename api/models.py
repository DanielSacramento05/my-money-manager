from flask_sqlalchemy import SQLAlchemy
import uuid

db = SQLAlchemy()


def gen_uuid():
    return str(uuid.uuid4())


class Subscription(db.Model):
    __tablename__ = "subscriptions"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(255), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    frequency = db.Column(db.String(20), nullable=False)  # monthly | yearly
    category = db.Column(db.String(100), nullable=False)
    next_payment = db.Column(db.String(20), nullable=False)
    active = db.Column(db.Boolean, default=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "amount": self.amount,
            "frequency": self.frequency,
            "category": self.category,
            "nextPayment": self.next_payment,
            "active": self.active,
        }


class Credit(db.Model):
    __tablename__ = "credits"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(255), nullable=False)
    total_amount = db.Column(db.Float, nullable=False)
    remaining_amount = db.Column(db.Float, nullable=False)
    monthly_payment = db.Column(db.Float, nullable=False)
    interest_rate = db.Column(db.Float, nullable=False)
    start_date = db.Column(db.String(20), nullable=False)
    end_date = db.Column(db.String(20), nullable=False)
    payments = db.relationship("CreditPayment", backref="credit", cascade="all, delete-orphan", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "totalAmount": self.total_amount,
            "remainingAmount": self.remaining_amount,
            "monthlyPayment": self.monthly_payment,
            "interestRate": self.interest_rate,
            "startDate": self.start_date,
            "endDate": self.end_date,
            "payments": [p.to_dict() for p in sorted(self.payments, key=lambda x: x.date, reverse=True)],
        }


class CreditPayment(db.Model):
    __tablename__ = "credit_payments"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    credit_id = db.Column(db.String(36), db.ForeignKey("credits.id"), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    date = db.Column(db.String(20), nullable=False)
    note = db.Column(db.String(255), nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "creditId": self.credit_id,
            "amount": self.amount,
            "date": self.date,
            "note": self.note,
        }


class CategoryRule(db.Model):
    __tablename__ = "category_rules"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    pattern = db.Column(db.String(255), nullable=False, unique=True)
    category = db.Column(db.String(100), nullable=False)
    is_manual = db.Column(db.Boolean, default=False)
    # expense | bill | salary | extra | ignore
    target_type = db.Column(db.String(20), nullable=False, default="expense")
    # bill id (target_type=bill) or person name (target_type=salary)
    target_id = db.Column(db.String(100), nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "pattern": self.pattern,
            "category": self.category,
            "isManual": self.is_manual,
            "targetType": self.target_type or "expense",
            "targetId": self.target_id,
        }


class Category(db.Model):
    __tablename__ = "categories"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(100), nullable=False)
    type = db.Column(db.String(20), nullable=False)  # expense | income
    __table_args__ = (db.UniqueConstraint("name", "type", name="uniq_name_type"),)

    def to_dict(self):
        return {"id": self.id, "name": self.name, "type": self.type}


class SavingsAccount(db.Model):
    __tablename__ = "savings"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(255), nullable=False)
    balance = db.Column(db.Float, nullable=False, default=0)
    goal = db.Column(db.Float, nullable=False)
    interest_rate = db.Column(db.Float, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "balance": self.balance,
            "goal": self.goal,
            "interestRate": self.interest_rate,
        }


class Bill(db.Model):
    __tablename__ = "bills"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(255), nullable=False)
    category = db.Column(db.String(50), nullable=False)  # agua|luz|internet|gas|telefone|seguros
    payment_day = db.Column(db.Integer, nullable=True)  # 1-31, for monthly/bimonthly/yearly
    frequency = db.Column(db.String(20), nullable=False, default="monthly")  # weekly | monthly | bimonthly | yearly
    weekly_amount = db.Column(db.Float, nullable=True)  # fixed amount per week
    day_of_week = db.Column(db.Integer, nullable=True)  # 0=Monday...6=Sunday, for weekly
    balance = db.Column(db.Float, nullable=True, default=0)  # current prepaid balance for weekly bills
    annual_amount = db.Column(db.Float, nullable=True)  # for yearly bills
    payment_month = db.Column(db.Integer, nullable=True)  # 1-12, for yearly bills
    payments = db.relationship("BillPayment", backref="bill", cascade="all, delete-orphan", lazy=True)
    topups = db.relationship("BillTopup", backref="bill", cascade="all, delete-orphan", lazy=True)

    def to_dict(self):
        month_label = None
        if self.frequency == "yearly" and self.payment_month:
            from datetime import date
            month_label = date(2024, self.payment_month, 1).strftime("%B")
        monthly_eq = None
        if self.frequency == "yearly" and self.annual_amount:
            monthly_eq = round(self.annual_amount / 12, 2)
        elif self.frequency == "weekly" and self.weekly_amount:
            monthly_eq = round(self.weekly_amount * 52 / 12, 2)
        return {
            "id": self.id,
            "name": self.name,
            "category": self.category,
            "paymentDay": self.payment_day,
            "frequency": self.frequency,
            "weeklyAmount": self.weekly_amount,
            "dayOfWeek": self.day_of_week,
            "balance": self.balance,
            "annualAmount": self.annual_amount,
            "monthlyEquivalent": monthly_eq,
            "paymentMonth": self.payment_month,
            "paymentMonthLabel": month_label,
            "payments": [p.to_dict() for p in self.payments],
            "topups": [t.to_dict() for t in self.topups],
        }


class BillPayment(db.Model):
    __tablename__ = "bill_payments"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    bill_id = db.Column(db.String(36), db.ForeignKey("bills.id"), nullable=False)
    month = db.Column(db.String(7), nullable=False)  # YYYY-MM
    amount = db.Column(db.Float, nullable=False)
    paid = db.Column(db.Boolean, default=True)

    def to_dict(self):
        return {
            "id": self.id,
            "billId": self.bill_id,
            "month": self.month,
            "amount": self.amount,
            "paid": self.paid,
        }


class BillTopup(db.Model):
    __tablename__ = "bill_topups"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    bill_id = db.Column(db.String(36), db.ForeignKey("bills.id"), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    date = db.Column(db.String(20), nullable=False)  # YYYY-MM-DD

    def to_dict(self):
        return {
            "id": self.id,
            "billId": self.bill_id,
            "amount": self.amount,
            "date": self.date,
        }


class Salary(db.Model):
    __tablename__ = "salaries"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    source = db.Column(db.String(255), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    net_amount = db.Column(db.Float, nullable=True)
    person = db.Column(db.String(50), nullable=False, default="Daniel")
    date = db.Column(db.String(20), nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "source": self.source,
            "amount": self.amount,
            "netAmount": self.net_amount,
            "person": self.person,
            "date": self.date,
        }


class ExtraIncome(db.Model):
    __tablename__ = "extra_income"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    description = db.Column(db.String(255), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    category = db.Column(db.String(100), nullable=False)
    date = db.Column(db.String(20), nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "description": self.description,
            "amount": self.amount,
            "category": self.category,
            "date": self.date,
        }


class Transaction(db.Model):
    __tablename__ = "transactions"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    description = db.Column(db.String(255), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    type = db.Column(db.String(20), nullable=False)  # income | expense
    category = db.Column(db.String(100), nullable=False)
    date = db.Column(db.String(20), nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "description": self.description,
            "amount": self.amount,
            "type": self.type,
            "category": self.category,
            "date": self.date,
        }
