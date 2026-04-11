from flask import Blueprint, request, jsonify
from models import db, Salary, ExtraIncome

bp = Blueprint("income", __name__, url_prefix="/api/income")


# ── Salaries ──
@bp.route("/salaries", methods=["GET"])
def list_salaries():
    items = Salary.query.order_by(Salary.date.desc()).all()
    return jsonify([i.to_dict() for i in items])


@bp.route("/salaries", methods=["POST"])
def create_salary():
    data = request.get_json()
    item = Salary(
        source=data["source"],
        amount=data["amount"],
        date=data["date"],
        net_amount=data.get("netAmount"),
        person=data.get("person", "Daniel"),
    )
    db.session.add(item)
    db.session.commit()
    return jsonify(item.to_dict()), 201


@bp.route("/salaries/<item_id>", methods=["DELETE"])
def delete_salary(item_id):
    item = Salary.query.get_or_404(item_id)
    db.session.delete(item)
    db.session.commit()
    return "", 204


# ── Extra Income ──
@bp.route("/extras", methods=["GET"])
def list_extras():
    items = ExtraIncome.query.order_by(ExtraIncome.date.desc()).all()
    return jsonify([i.to_dict() for i in items])


@bp.route("/extras", methods=["POST"])
def create_extra():
    data = request.get_json()
    item = ExtraIncome(
        description=data["description"],
        amount=data["amount"],
        category=data["category"],
        date=data["date"],
    )
    db.session.add(item)
    db.session.commit()
    return jsonify(item.to_dict()), 201


@bp.route("/extras/<item_id>", methods=["DELETE"])
def delete_extra(item_id):
    item = ExtraIncome.query.get_or_404(item_id)
    db.session.delete(item)
    db.session.commit()
    return "", 204
