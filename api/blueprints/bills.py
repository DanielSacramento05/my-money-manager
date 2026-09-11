from flask import Blueprint, request, jsonify
from models import db, Bill, BillPayment, BillTopup
from datetime import date

bp = Blueprint("bills", __name__, url_prefix="/api/bills")


@bp.route("", methods=["GET"])
def list_all():
    include_archived = request.args.get("includeArchived") in ("1", "true", "yes")
    query = Bill.query if include_archived else Bill.query.filter(Bill.archived.is_(False))
    return jsonify([i.to_dict() for i in query.all()])


@bp.route("", methods=["POST"])
def create():
    data = request.get_json()
    item = Bill(
        name=data["name"],
        category=data["category"],
        payment_day=data.get("paymentDay"),
        frequency=data.get("frequency", "monthly"),
        weekly_amount=data.get("weeklyAmount"),
        day_of_week=data.get("dayOfWeek"),
        annual_amount=data.get("annualAmount"),
        payment_month=data.get("paymentMonth"),
    )
    db.session.add(item)
    db.session.commit()
    return jsonify(item.to_dict()), 201


@bp.route("/<item_id>", methods=["DELETE"])
def delete(item_id):
    # Soft delete: a conta deixa de aparecer, mas pagamentos/histórico ficam guardados
    item = Bill.query.get_or_404(item_id)
    item.archived = True
    db.session.commit()
    return "", 204


@bp.route("/<item_id>/topup", methods=["POST"])
def topup(item_id):
    item = Bill.query.get_or_404(item_id)
    data = request.get_json()
    amount = data["amount"]
    topup_date = data.get("date", date.today().isoformat())
    item.balance = (item.balance or 0) + amount
    topup_record = BillTopup(bill_id=item_id, amount=amount, date=topup_date)
    db.session.add(topup_record)
    db.session.commit()
    return jsonify(item.to_dict()), 200


@bp.route("/<item_id>/topups", methods=["GET"])
def list_topups(item_id):
    Bill.query.get_or_404(item_id)
    topups = BillTopup.query.filter_by(bill_id=item_id).order_by(BillTopup.date.desc()).all()
    return jsonify([t.to_dict() for t in topups])


@bp.route("/<item_id>/topups/<topup_id>", methods=["DELETE"])
def delete_topup(item_id, topup_id):
    topup_record = BillTopup.query.filter_by(id=topup_id, bill_id=item_id).first_or_404()
    item = Bill.query.get_or_404(item_id)
    item.balance = (item.balance or 0) - topup_record.amount
    db.session.delete(topup_record)
    db.session.commit()
    return jsonify(item.to_dict()), 200


@bp.route("/<item_id>/balance", methods=["PATCH"])
def update_balance(item_id):
    item = Bill.query.get_or_404(item_id)
    data = request.get_json()
    item.balance = data["balance"]
    db.session.commit()
    return jsonify(item.to_dict()), 200


@bp.route("/<item_id>/payments", methods=["GET"])
def list_payments(item_id):
    Bill.query.get_or_404(item_id)
    payments = BillPayment.query.filter_by(bill_id=item_id).order_by(BillPayment.month.desc()).all()
    return jsonify([p.to_dict() for p in payments])


@bp.route("/<item_id>/payments", methods=["POST"])
def add_payment(item_id):
    Bill.query.get_or_404(item_id)
    data = request.get_json()
    payment = BillPayment(
        bill_id=item_id,
        month=data["month"],
        amount=data["amount"],
        paid=data.get("paid", True),
    )
    db.session.add(payment)
    db.session.commit()
    return jsonify(payment.to_dict()), 201


@bp.route("/<item_id>/payments/<payment_id>", methods=["DELETE"])
def delete_payment(item_id, payment_id):
    payment = BillPayment.query.filter_by(id=payment_id, bill_id=item_id).first_or_404()
    db.session.delete(payment)
    db.session.commit()
    return "", 204
